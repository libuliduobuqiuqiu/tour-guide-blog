package service

import (
	"context"
	"crypto/sha1"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"io"
	"log"
	"mime"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/spf13/viper"
)

const (
	socialSettingsKey = "social_settings"
	socialFeedKey     = "social_feed_cache"
)

type SocialPlatformSettings struct {
	Username     string `json:"username"`
	ProfileURL   string `json:"profile_url"`
	PostLimit    int    `json:"post_limit"`
	AccountID    string `json:"account_id"`
	ClientID     string `json:"client_id"`
	ClientSecret string `json:"client_secret"`
	RedirectURI  string `json:"redirect_uri"`
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
}

type SocialAdminSettings struct {
	Instagram SocialPlatformSettings `json:"instagram"`
	TikTok    SocialPlatformSettings `json:"tiktok"`
}

type SocialFeedItem struct {
	ID           string `json:"id"`
	Platform     string `json:"platform"`
	Caption      string `json:"caption"`
	Permalink    string `json:"permalink"`
	MediaType    string `json:"media_type"`
	MediaURL     string `json:"media_url"`
	ThumbnailURL string `json:"thumbnail_url"`
	Timestamp    string `json:"timestamp"`
}

type SocialFeedCache struct {
	Instagram    []SocialFeedItem `json:"instagram"`
	TikTok       []SocialFeedItem `json:"tiktok"`
	LastSyncAt   string           `json:"last_sync_at"`
	LastError    string           `json:"last_error"`
	LastPlatform string           `json:"last_platform"`
}

type SocialPlatformStatus struct {
	Configured    bool   `json:"configured"`
	Connected     bool   `json:"connected"`
	Username      string `json:"username"`
	ItemCount     int    `json:"item_count"`
	LastSyncAt    string `json:"last_sync_at"`
	LastSyncError string `json:"last_sync_error"`
}

type SocialStatus struct {
	Instagram SocialPlatformStatus `json:"instagram"`
	TikTok    SocialPlatformStatus `json:"tiktok"`
}

type SocialPublicFeed struct {
	Instagram []SocialFeedItem `json:"instagram"`
	TikTok    []SocialFeedItem `json:"tiktok"`
}

type SocialService struct{}

var Social = &SocialService{}

func (s *SocialService) GetAdminSettings() (*SocialAdminSettings, error) {
	settings := &SocialAdminSettings{}
	if err := s.readConfigJSON(socialSettingsKey, settings); err != nil {
		return settings, nil
	}
	return settings, nil
}

func (s *SocialService) UpdateAdminSettings(settings *SocialAdminSettings) error {
	s.normalizeSettings(settings)
	return s.writeConfigJSON(socialSettingsKey, settings)
}

func (s *SocialService) GetPublicFeed() (*SocialPublicFeed, error) {
	cache, _ := s.getFeedCache()
	return &SocialPublicFeed{
		Instagram: cache.Instagram,
		TikTok:    cache.TikTok,
	}, nil
}

func (s *SocialService) GetStatus() (*SocialStatus, error) {
	settings, _ := s.GetAdminSettings()
	cache, _ := s.getFeedCache()

	return &SocialStatus{
		Instagram: SocialPlatformStatus{
			Configured:    isPlatformConfigured(settings.Instagram),
			Connected:     settings.Instagram.AccessToken != "" || settings.Instagram.ProfileURL != "",
			Username:      settings.Instagram.Username,
			ItemCount:     len(cache.Instagram),
			LastSyncAt:    cache.LastSyncAt,
			LastSyncError: selectPlatformError(cache, "instagram"),
		},
		TikTok: SocialPlatformStatus{
			Configured:    isPlatformConfigured(settings.TikTok),
			Connected:     settings.TikTok.AccessToken != "" || settings.TikTok.ProfileURL != "",
			Username:      settings.TikTok.Username,
			ItemCount:     len(cache.TikTok),
			LastSyncAt:    cache.LastSyncAt,
			LastSyncError: selectPlatformError(cache, "tiktok"),
		},
	}, nil
}

func (s *SocialService) Sync(platform string) error {
	start := time.Now()
	settings, _ := s.GetAdminSettings()
	cache, _ := s.getFeedCache()

	log.Printf("[social-sync] start platform=%s ig_url=%q tt_url=%q", platform, settings.Instagram.ProfileURL, settings.TikTok.ProfileURL)

	nextInstagram := cache.Instagram
	nextTikTok := cache.TikTok
	var err error
	switch platform {
	case "instagram":
		nextInstagram, err = s.syncInstagram(settings.Instagram)
	case "tiktok":
		nextTikTok, err = s.syncTikTok(settings.TikTok)
	case "all":
		var errs []string
		igItems, igErr := s.syncInstagram(settings.Instagram)
		if igErr != nil {
			log.Printf("[social-sync] all: instagram failed: %v", igErr)
			errs = append(errs, fmt.Sprintf("instagram: %v", igErr))
		} else {
			nextInstagram = igItems
		}
		ttItems, ttErr := s.syncTikTok(settings.TikTok)
		if ttErr != nil {
			log.Printf("[social-sync] all: tiktok failed: %v", ttErr)
			errs = append(errs, fmt.Sprintf("tiktok: %v", ttErr))
		} else {
			nextTikTok = ttItems
		}
		if len(errs) > 0 {
			err = errors.New(strings.Join(errs, " | "))
		}
	default:
		return errors.New("unsupported platform")
	}

	cache.Instagram = nextInstagram
	cache.TikTok = nextTikTok
	cache.LastPlatform = platform
	cache.LastSyncAt = time.Now().UTC().Format(time.RFC3339)
	if err != nil {
		log.Printf("[social-sync] failed platform=%s elapsed=%s err=%v", platform, time.Since(start).Round(time.Millisecond), err)
		cache.LastError = fmt.Sprintf("%s: %s", platform, err.Error())
		_ = s.writeConfigJSON(socialFeedKey, cache)
		return err
	}

	cache.LastError = ""
	log.Printf("[social-sync] succeeded platform=%s ig=%d tt=%d elapsed=%s", platform, len(cache.Instagram), len(cache.TikTok), time.Since(start).Round(time.Millisecond))
	return s.writeConfigJSON(socialFeedKey, cache)
}

func (s *SocialService) syncInstagram(settings SocialPlatformSettings) ([]SocialFeedItem, error) {
	if settings.AccessToken == "" || settings.AccountID == "" {
		return s.syncInstagramPublic(settings)
	}

	if settings.AccountID == "" {
		return nil, errors.New("instagram account id is required")
	}
	if settings.AccessToken == "" {
		return nil, errors.New("instagram access token is required")
	}

	params := url.Values{}
	params.Set("fields", "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp")
	params.Set("limit", strconv.Itoa(sanitizePostLimit(settings.PostLimit)))
	params.Set("access_token", settings.AccessToken)

	endpoint := fmt.Sprintf("https://graph.facebook.com/v23.0/%s/media?%s", url.PathEscape(settings.AccountID), params.Encode())
	var response struct {
		Data []struct {
			ID           string `json:"id"`
			Caption      string `json:"caption"`
			MediaType    string `json:"media_type"`
			MediaURL     string `json:"media_url"`
			ThumbnailURL string `json:"thumbnail_url"`
			Permalink    string `json:"permalink"`
			Timestamp    string `json:"timestamp"`
		} `json:"data"`
		Error *struct {
			Message string `json:"message"`
		} `json:"error"`
	}

	if err := fetchJSON(endpoint, &response); err != nil {
		return nil, err
	}
	if response.Error != nil {
		return nil, errors.New(response.Error.Message)
	}

	items := make([]SocialFeedItem, 0, len(response.Data))
	for _, item := range response.Data {
		mediaURL := item.MediaURL
		if mediaURL == "" {
			mediaURL = item.ThumbnailURL
		}
		items = append(items, SocialFeedItem{
			ID:           item.ID,
			Platform:     "instagram",
			Caption:      item.Caption,
			Permalink:    item.Permalink,
			MediaType:    strings.ToLower(item.MediaType),
			MediaURL:     mediaURL,
			ThumbnailURL: item.ThumbnailURL,
			Timestamp:    item.Timestamp,
		})
	}
	return s.localizeFeedMedia(items)
}

func (s *SocialService) syncTikTok(settings SocialPlatformSettings) ([]SocialFeedItem, error) {
	items, err := s.syncTikTokYTDLP(settings)
	if err == nil && len(items) > 0 {
		return items, nil
	}

	publicItems, publicErr := s.syncTikTokPublic(settings)
	if publicErr == nil {
		return publicItems, nil
	}
	if err != nil {
		return nil, fmt.Errorf("yt-dlp sync failed: %v; public sync failed: %w", err, publicErr)
	}
	return nil, publicErr
}

func (s *SocialService) getFeedCache() (*SocialFeedCache, error) {
	cache := &SocialFeedCache{}
	if err := s.readConfigJSON(socialFeedKey, cache); err != nil {
		return cache, nil
	}
	return cache, nil
}

func (s *SocialService) normalizeSettings(settings *SocialAdminSettings) {
	settings.Instagram.Username = strings.TrimSpace(settings.Instagram.Username)
	settings.Instagram.ProfileURL = strings.TrimSpace(settings.Instagram.ProfileURL)
	settings.Instagram.AccountID = strings.TrimSpace(settings.Instagram.AccountID)
	settings.Instagram.ClientID = strings.TrimSpace(settings.Instagram.ClientID)
	settings.Instagram.ClientSecret = strings.TrimSpace(settings.Instagram.ClientSecret)
	settings.Instagram.RedirectURI = strings.TrimSpace(settings.Instagram.RedirectURI)
	settings.Instagram.AccessToken = strings.TrimSpace(settings.Instagram.AccessToken)
	settings.Instagram.RefreshToken = strings.TrimSpace(settings.Instagram.RefreshToken)
	settings.Instagram.PostLimit = sanitizePostLimit(settings.Instagram.PostLimit)

	settings.TikTok.Username = strings.TrimSpace(settings.TikTok.Username)
	settings.TikTok.ProfileURL = strings.TrimSpace(settings.TikTok.ProfileURL)
	settings.TikTok.AccountID = strings.TrimSpace(settings.TikTok.AccountID)
	settings.TikTok.ClientID = strings.TrimSpace(settings.TikTok.ClientID)
	settings.TikTok.ClientSecret = strings.TrimSpace(settings.TikTok.ClientSecret)
	settings.TikTok.RedirectURI = strings.TrimSpace(settings.TikTok.RedirectURI)
	settings.TikTok.AccessToken = strings.TrimSpace(settings.TikTok.AccessToken)
	settings.TikTok.RefreshToken = strings.TrimSpace(settings.TikTok.RefreshToken)
	settings.TikTok.PostLimit = sanitizePostLimit(settings.TikTok.PostLimit)

	settings.Instagram.Username = normalizePlatformUsername("instagram", settings.Instagram.ProfileURL, settings.Instagram.Username)
	settings.TikTok.Username = normalizePlatformUsername("tiktok", settings.TikTok.ProfileURL, settings.TikTok.Username)
}

func (s *SocialService) readConfigJSON(key string, dest interface{}) error {
	item, err := Config.GetByKey(key)
	if err != nil {
		return err
	}
	if item.Value == "" {
		return errors.New("empty config")
	}
	return json.Unmarshal([]byte(item.Value), dest)
}

func (s *SocialService) writeConfigJSON(key string, value interface{}) error {
	payload, err := json.Marshal(value)
	if err != nil {
		return err
	}
	return Config.Update(key, string(payload))
}

func isPlatformConfigured(settings SocialPlatformSettings) bool {
	return settings.ProfileURL != "" || settings.ClientID != "" || settings.AccountID != "" || settings.RedirectURI != ""
}

func selectPlatformError(cache *SocialFeedCache, platform string) string {
	if !strings.HasPrefix(cache.LastError, platform+":") {
		return ""
	}
	return strings.TrimSpace(strings.TrimPrefix(cache.LastError, platform+":"))
}

func fetchJSON(endpoint string, target interface{}) error {
	return fetchJSONWithHeaders(endpoint, nil, target)
}

func fetchJSONWithHeaders(endpoint string, headers map[string]string, target interface{}) error {
	req, err := http.NewRequest(http.MethodGet, endpoint, nil)
	if err != nil {
		return err
	}
	for key, value := range headers {
		req.Header.Set(key, value)
	}

	client := &http.Client{Timeout: 20 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return err
	}
	if resp.StatusCode >= 400 {
		return fmt.Errorf("remote API returned %d: %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}
	return json.Unmarshal(body, target)
}

func fetchBody(endpoint string, headers map[string]string) ([]byte, error) {
	req, err := http.NewRequest(http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, err
	}
	for key, value := range headers {
		req.Header.Set(key, value)
	}

	client := &http.Client{Timeout: 20 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}
	if resp.StatusCode >= 400 {
		return nil, fmt.Errorf("remote page returned %d: %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}
	return body, nil
}

func (s *SocialService) syncInstagramPublic(settings SocialPlatformSettings) ([]SocialFeedItem, error) {
	username := normalizePlatformUsername("instagram", settings.ProfileURL, settings.Username)
	if username == "" {
		return nil, errors.New("instagram profile url or username is required")
	}

	limit := sanitizePostLimit(settings.PostLimit)
	var diagnostics []string

	// Strategy 1: Fetch public profile HTML with standard browser navigation headers (returns embedded Polaris JSON).
	profilePageURL := fmt.Sprintf("https://www.instagram.com/%s/", url.PathEscape(username))
	body, htmlErr := fetchBody(profilePageURL, map[string]string{
		"Accept":          "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
		"Accept-Language": "en-US,en;q=0.9",
		"Referer":         "https://www.instagram.com/",
		"Sec-Fetch-Dest":  "document",
		"Sec-Fetch-Mode":  "navigate",
		"Sec-Fetch-Site":  "none",
		"User-Agent":      defaultBrowserUA,
	})
	if htmlErr == nil {
		items := extractInstagramItemsFromHTML(body, username, limit)
		log.Printf("[social-sync][instagram] html fetch ok username=%s bytes=%d parsed=%d", username, len(body), len(items))
		if len(items) > 0 {
			return s.localizeFeedMedia(items)
		}
		diagnostics = append(diagnostics, fmt.Sprintf("profile HTML (%d bytes) yielded 0 posts", len(body)))
	} else {
		log.Printf("[social-sync][instagram] html fetch failed username=%s err=%v", username, htmlErr)
		diagnostics = append(diagnostics, fmt.Sprintf("profile HTML failed: %v", htmlErr))
	}

	// Strategy 2: Fallback to web_profile_info API endpoints.
	apiHeaders := map[string]string{
		"Accept":           "*/*",
		"Referer":          profilePageURL,
		"User-Agent":       defaultBrowserUA,
		"X-IG-App-ID":      "936619743392459",
		"X-ASBD-ID":        "129477",
		"X-Requested-With": "XMLHttpRequest",
	}
	for _, host := range []string{"https://www.instagram.com", "https://i.instagram.com"} {
		endpoint := fmt.Sprintf("%s/api/v1/users/web_profile_info/?username=%s", host, url.QueryEscape(username))
		var payload map[string]interface{}
		if apiErr := fetchJSONWithHeaders(endpoint, apiHeaders, &payload); apiErr == nil {
			if items := extractInstagramItemsFromPayload(payload, limit); len(items) > 0 {
				log.Printf("[social-sync][instagram] api fetch ok host=%s username=%s parsed=%d", host, username, len(items))
				return s.localizeFeedMedia(items)
			}
			diagnostics = append(diagnostics, fmt.Sprintf("%s web_profile_info returned 0 posts", host))
		} else {
			log.Printf("[social-sync][instagram] api fetch failed host=%s username=%s err=%v", host, username, apiErr)
			diagnostics = append(diagnostics, fmt.Sprintf("%s web_profile_info failed: %v", host, trimDiagnosticErr(apiErr)))
		}
	}

	return nil, fmt.Errorf(
		"instagram public sync found no posts for @%s (%s)",
		username,
		strings.Join(diagnostics, "; "),
	)
}

func trimDiagnosticErr(err error) string {
	if err == nil {
		return ""
	}
	msg := strings.TrimSpace(err.Error())
	if len(msg) > 180 {
		return msg[:180] + "..."
	}
	return msg
}

func (s *SocialService) syncTikTokPublic(settings SocialPlatformSettings) ([]SocialFeedItem, error) {
	username := normalizePlatformUsername("tiktok", settings.ProfileURL, settings.Username)
	if username == "" {
		return nil, errors.New("tiktok profile url or username is required")
	}

	endpoint := fmt.Sprintf("https://www.tiktok.com/@%s", username)
	body, err := fetchBody(endpoint, map[string]string{
		"Accept":     "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
		"User-Agent": defaultBrowserUA,
	})
	if err != nil {
		return nil, err
	}

	payload, err := extractTikTokPayload(body)
	if err != nil {
		return nil, err
	}

	items := extractTikTokItemsFromPayload(payload, username, settings.PostLimit)

	if len(items) == 0 {
		if profile, ok := firstMapPath(payload, []string{"__DEFAULT_SCOPE__", "webapp.user-detail", "userInfo"}); ok {
			if stats, ok := firstMapPath(profile, []string{"stats"}); ok {
				if firstInt64FromMap(stats, "videoCount") > 0 {
					return nil, errors.New("tiktok public sync found no posts in the page payload; TikTok now returns account info but not the post list for this profile, and the remaining feed request appears to require signed client-side calls")
				}
			}
		}
		return nil, errors.New("tiktok public sync found no posts; the profile may be private or the page structure may have changed")
	}

	return s.localizeFeedMedia(items)
}

type ytDLPPlaylistResult struct {
	ChannelID string       `json:"channel_id"`
	Entries   []ytDLPEntry `json:"entries"`
}

type ytDLPEntry struct {
	ID          string              `json:"id"`
	URL         string              `json:"url"`
	Title       string              `json:"title"`
	Description string              `json:"description"`
	Timestamp   int64               `json:"timestamp"`
	ChannelID   string              `json:"channel_id"`
	Thumbnails  []ytDLPThumbnailRef `json:"thumbnails"`
}

type ytDLPThumbnailRef struct {
	ID  string `json:"id"`
	URL string `json:"url"`
}

func (s *SocialService) syncTikTokYTDLP(settings SocialPlatformSettings) ([]SocialFeedItem, error) {
	username := normalizePlatformUsername("tiktok", settings.ProfileURL, settings.Username)
	profileURL := strings.TrimSpace(settings.ProfileURL)
	if username == "" && !strings.HasPrefix(profileURL, "tiktokuser:") {
		return nil, errors.New("tiktok profile url or username is required")
	}

	bin, err := findYTDLPBinary()
	if err != nil {
		return nil, err
	}

	if profileURL == "" {
		profileURL = fmt.Sprintf("https://www.tiktok.com/@%s", username)
	}

	limit := sanitizePostLimit(settings.PostLimit)
	ctx, cancel := context.WithTimeout(context.Background(), 90*time.Second)
	defer cancel()

	// Build ordered candidate targets:
	// 1. Direct target (if user supplied tiktokuser:<secUid>, or standard @username profile URL).
	// 2. If profile URL is a single video URL, resolve channel_id first.
	// 3. If profile URL hits SlardarWAF ("Unable to extract secondary user ID"), resolve channel_id
	//    from any cached video of the same @username and retry via tiktokuser:<channel_id>.
	var result ytDLPPlaylistResult
	var lastErr error

	target := profileURL
	if strings.Contains(profileURL, "/video/") {
		if chID, chErr := extractTikTokChannelID(ctx, bin, profileURL); chErr == nil && chID != "" {
			target = "tiktokuser:" + chID
		}
	}

	result, lastErr = fetchTikTokPlaylistWithRetry(ctx, bin, target, limit, 2)
	if lastErr != nil && !strings.HasPrefix(target, "tiktokuser:") && strings.Contains(lastErr.Error(), "Unable to extract secondary user ID") {
		log.Printf("[social-sync][tiktok] profile page blocked by TikTok WAF for @%s; trying cached video channel_id fallback", username)
		if cachedVideoURL := s.findCachedTikTokVideoURL(username); cachedVideoURL != "" {
			if chID, chErr := extractTikTokChannelID(ctx, bin, cachedVideoURL); chErr == nil && chID != "" {
				log.Printf("[social-sync][tiktok] resolved channel_id=%s from cached video; retrying via tiktokuser:", chID)
				if fallbackRes, fallbackErr := fetchTikTokPlaylistWithRetry(ctx, bin, "tiktokuser:"+chID, limit, 2); fallbackErr == nil {
					result = fallbackRes
					lastErr = nil
				} else {
					lastErr = fmt.Errorf("%v (tiktokuser fallback also failed: %v)", lastErr, fallbackErr)
				}
			}
		}
	}

	if lastErr != nil {
		return nil, lastErr
	}

	if len(result.Entries) == 0 {
		return nil, errors.New("yt-dlp returned no tiktok posts")
	}

	items := make([]SocialFeedItem, 0, min(limit, len(result.Entries)))
	for _, entry := range result.Entries {
		item, ok := buildTikTokFeedItemFromYTDLP(entry, username)
		if !ok {
			continue
		}
		items = append(items, item)
		if len(items) >= limit {
			break
		}
	}
	if len(items) == 0 {
		return nil, errors.New("yt-dlp returned no usable tiktok posts")
	}

	return s.localizeFeedMedia(items)
}

func fetchTikTokPlaylistWithRetry(ctx context.Context, bin, target string, limit, maxAttempts int) (ytDLPPlaylistResult, error) {
	var lastErr error
	for attempt := 1; attempt <= maxAttempts; attempt++ {
		if attempt > 1 {
			select {
			case <-ctx.Done():
				return ytDLPPlaylistResult{}, errors.New("yt-dlp tiktok sync timed out")
			case <-time.After(2500 * time.Millisecond):
			}
		}

		cmd := exec.CommandContext(
			ctx,
			bin,
			"--no-warnings",
			"-J",
			"--flat-playlist",
			"--playlist-end", strconv.Itoa(limit),
			target,
		)
		output, err := cmd.Output()
		if ctx.Err() == context.DeadlineExceeded {
			return ytDLPPlaylistResult{}, errors.New("yt-dlp tiktok sync timed out")
		}
		if err != nil {
			if exitErr, ok := err.(*exec.ExitError); ok {
				detail := strings.TrimSpace(string(exitErr.Stderr))
				if detail != "" {
					lastErr = fmt.Errorf("yt-dlp execution failed: %s", detail)
				} else {
					lastErr = fmt.Errorf("yt-dlp execution failed: %w", err)
				}
			} else {
				lastErr = fmt.Errorf("yt-dlp execution failed: %w", err)
			}
			// Don't burn retry delay on WAF secondary user ID error when caller has a channel_id fallback.
			if strings.Contains(lastErr.Error(), "Unable to extract secondary user ID") {
				return ytDLPPlaylistResult{}, lastErr
			}
			log.Printf("[social-sync][tiktok] yt-dlp attempt %d/%d failed for %s: %v", attempt, maxAttempts, target, lastErr)
			continue
		}

		var result ytDLPPlaylistResult
		if err := json.Unmarshal(output, &result); err != nil {
			lastErr = fmt.Errorf("failed to parse yt-dlp output: %w", err)
			continue
		}
		if len(result.Entries) == 0 {
			lastErr = errors.New("yt-dlp returned no tiktok posts")
			log.Printf("[social-sync][tiktok] yt-dlp attempt %d/%d returned 0 entries for %s", attempt, maxAttempts, target)
			continue
		}
		return result, nil
	}
	return ytDLPPlaylistResult{}, lastErr
}

func extractTikTokChannelID(ctx context.Context, bin, videoURL string) (string, error) {
	cmd := exec.CommandContext(ctx, bin, "--no-warnings", "-J", "--no-download", videoURL)
	output, err := cmd.Output()
	if err != nil {
		return "", err
	}
	var meta struct {
		ChannelID string `json:"channel_id"`
	}
	if err := json.Unmarshal(output, &meta); err != nil {
		return "", err
	}
	return strings.TrimSpace(meta.ChannelID), nil
}

func (s *SocialService) findCachedTikTokVideoURL(username string) string {
	cache, err := s.getFeedCache()
	if err != nil || cache == nil {
		return ""
	}
	needle := "/@" + strings.ToLower(strings.TrimPrefix(strings.TrimSpace(username), "@")) + "/video/"
	for _, item := range cache.TikTok {
		permalink := strings.TrimSpace(item.Permalink)
		if permalink != "" && strings.Contains(strings.ToLower(permalink), needle) {
			return permalink
		}
	}
	return ""
}

func findYTDLPBinary() (string, error) {
	candidates := []string{
		strings.TrimSpace(viper.GetString("social.tiktok.yt_dlp_bin")),
		strings.TrimSpace(os.Getenv("SOCIAL_TIKTOK_YT_DLP_BIN")),
		"/tmp/yt-dlp",
	}

	for _, candidate := range candidates {
		if candidate == "" {
			continue
		}
		if _, err := os.Stat(candidate); err == nil {
			return candidate, nil
		}
	}

	if bin, err := exec.LookPath("yt-dlp"); err == nil {
		return bin, nil
	}

	return "", errors.New("yt-dlp binary not found; set social.tiktok.yt_dlp_bin or SOCIAL_TIKTOK_YT_DLP_BIN")
}

const defaultBrowserUA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36"

func sanitizePostLimit(limit int) int {
	if limit <= 0 {
		return 12
	}
	if limit > 24 {
		return 24
	}
	return limit
}

func normalizePlatformUsername(platform, profileURL, fallback string) string {
	fallback = strings.TrimSpace(strings.TrimPrefix(fallback, "@"))
	if profileURL == "" {
		return fallback
	}

	parsed, err := url.Parse(profileURL)
	if err != nil {
		return fallback
	}

	segments := strings.Split(strings.Trim(parsed.Path, "/"), "/")
	if len(segments) == 0 {
		return fallback
	}

	switch platform {
	case "instagram":
		return strings.TrimPrefix(segments[0], "@")
	case "tiktok":
		return strings.TrimPrefix(segments[0], "@")
	default:
		return fallback
	}
}

func normalizeUnixTimestamp(value int64) string {
	if value <= 0 {
		return ""
	}
	return time.Unix(value, 0).UTC().Format(time.RFC3339)
}

func firstMapPath(root map[string]interface{}, paths ...[]string) (map[string]interface{}, bool) {
	for _, path := range paths {
		if value, ok := mapPath(root, path...); ok {
			if mapped, ok := value.(map[string]interface{}); ok {
				return mapped, true
			}
		}
	}
	return nil, false
}

func firstSlicePath(root map[string]interface{}, paths ...[]string) ([]interface{}, bool) {
	for _, path := range paths {
		if value, ok := mapPath(root, path...); ok {
			if list, ok := value.([]interface{}); ok {
				return list, true
			}
		}
	}
	return nil, false
}

func mapPath(root map[string]interface{}, path ...string) (interface{}, bool) {
	var current interface{} = root
	for _, key := range path {
		node, ok := current.(map[string]interface{})
		if !ok {
			return nil, false
		}
		next, exists := node[key]
		if !exists {
			return nil, false
		}
		current = next
	}
	return current, true
}

func nestedMap(root map[string]interface{}, key string) map[string]interface{} {
	if value, ok := root[key].(map[string]interface{}); ok {
		return value
	}
	return nil
}

func sliceValueFromMap(root map[string]interface{}, key string) []interface{} {
	if value, ok := root[key].([]interface{}); ok {
		return value
	}
	return nil
}

func flattenMapSlice(items []interface{}) []map[string]interface{} {
	result := make([]map[string]interface{}, 0, len(items))
	for _, item := range items {
		if mapped, ok := item.(map[string]interface{}); ok {
			result = append(result, mapped)
		}
	}
	return result
}

func extractInstagramEdges(root map[string]interface{}) []map[string]interface{} {
	if edges, ok := root["edges"].([]interface{}); ok {
		return flattenMapSlice(edges)
	}
	return nil
}

func extractInstagramCaption(node map[string]interface{}) string {
	edgeCaption := nestedMap(node, "edge_media_to_caption")
	if len(edgeCaption) == 0 {
		return ""
	}
	edges := sliceValueFromMap(edgeCaption, "edges")
	if len(edges) == 0 {
		return ""
	}
	firstEdge, ok := edges[0].(map[string]interface{})
	if !ok {
		return ""
	}
	captionNode := nestedMap(firstEdge, "node")
	if len(captionNode) == 0 {
		return ""
	}
	return stringValueFromMap(captionNode, "text")
}

func extractInstagramItemsFromPayload(payload map[string]interface{}, limit int) []SocialFeedItem {
	userMap, ok := firstMapPath(payload,
		[]string{"data", "user"},
		[]string{"user"},
	)
	if !ok {
		return nil
	}

	candidates := []map[string]interface{}{}
	if feedMap, ok := firstMapPath(userMap,
		[]string{"edge_owner_to_timeline_media"},
		[]string{"xdt_api__v1__feed__user_timeline_graphql_connection"},
	); ok {
		candidates = extractInstagramEdges(feedMap)
	}

	if len(candidates) == 0 {
		if timelineMedia, ok := firstSlicePath(userMap,
			[]string{"edge_felix_video_timeline", "edges"},
			[]string{"edge_owner_to_timeline_media", "edges"},
		); ok {
			candidates = flattenMapSlice(timelineMedia)
		}
	}

	items := make([]SocialFeedItem, 0, len(candidates))
	for _, candidate := range candidates {
		node := nestedMap(candidate, "node")
		if len(node) == 0 {
			node = candidate
		}

		id := stringValueFromMap(node, "id")
		shortcode := stringValueFromMap(node, "shortcode")
		if id == "" || shortcode == "" {
			continue
		}

		imageURL := firstStringFromMap(node, "display_url", "thumbnail_src", "display_src")
		caption := extractInstagramCaption(node)
		timestamp := normalizeUnixTimestamp(firstInt64FromMap(node, "taken_at_timestamp"))
		mediaType := "image"
		if boolValueFromMap(node, "is_video") {
			mediaType = "video"
		}

		items = append(items, SocialFeedItem{
			ID:           id,
			Platform:     "instagram",
			Caption:      caption,
			Permalink:    fmt.Sprintf("https://www.instagram.com/p/%s/", shortcode),
			MediaType:    mediaType,
			MediaURL:     imageURL,
			ThumbnailURL: imageURL,
			Timestamp:    timestamp,
		})
		if len(items) >= limit {
			break
		}
	}

	return items
}

var instagramJSONScriptPattern = regexp.MustCompile(`(?s)<script[^>]*type="application/json"[^>]*>(.*?)</script>`)

func extractInstagramItemsFromHTML(body []byte, username string, limit int) []SocialFeedItem {
	limit = sanitizePostLimit(limit)

	if polarisItems := extractInstagramPolarisItemsFromHTML(body, limit); len(polarisItems) > 0 {
		return polarisItems
	}

	pattern := regexp.MustCompile(`"shortcode":"([^"]+)".*?"display_url":"([^"]+)".*?"taken_at_timestamp":([0-9]+).*?"id":"([0-9]+)"`)
	matches := pattern.FindAllSubmatch(body, limit)
	if len(matches) == 0 {
		return nil
	}

	items := make([]SocialFeedItem, 0, len(matches))
	seen := map[string]bool{}
	for _, match := range matches {
		if len(match) != 5 {
			continue
		}

		shortcode := string(match[1])
		imageURL := decodeEscapedURL(string(match[2]))
		timestamp, _ := strconv.ParseInt(string(match[3]), 10, 64)
		id := string(match[4])
		if seen[id] {
			continue
		}
		seen[id] = true

		items = append(items, SocialFeedItem{
			ID:           id,
			Platform:     "instagram",
			Caption:      "",
			Permalink:    fmt.Sprintf("https://www.instagram.com/p/%s/", shortcode),
			MediaType:    "image",
			MediaURL:     imageURL,
			ThumbnailURL: imageURL,
			Timestamp:    normalizeUnixTimestamp(timestamp),
		})
	}

	return items
}

func extractInstagramPolarisItemsFromHTML(body []byte, limit int) []SocialFeedItem {
	scriptMatches := instagramJSONScriptPattern.FindAllSubmatch(body, -1)
	if len(scriptMatches) == 0 {
		return nil
	}

	items := make([]SocialFeedItem, 0, limit)
	seen := map[string]bool{}

	var walk func(interface{})
	walk = func(value interface{}) {
		if len(items) >= limit {
			return
		}
		switch typed := value.(type) {
		case map[string]interface{}:
			if code := firstStringFromMap(typed, "code", "shortcode"); code != "" {
				imageURL := extractInstagramNodeImageURL(typed)
				if imageURL != "" && !seen[code] {
					id := firstStringFromMap(typed, "pk", "id")
					id = strings.TrimPrefix(id, "POLARIS_")
					if id == "" {
						id = code
					}
					seen[code] = true

					caption := ""
					if captionMap := nestedMap(typed, "caption"); len(captionMap) > 0 {
						caption = stringValueFromMap(captionMap, "text")
					}
					if caption == "" {
						caption = extractInstagramCaption(typed)
					}
					if caption == "" {
						caption = stringValueFromMap(typed, "accessibility_caption")
					}

					mediaType := "image"
					productType := strings.ToLower(stringValueFromMap(typed, "product_type"))
					if int64ValueFromMap(typed, "media_type") == 2 || productType == "clips" || boolValueFromMap(typed, "is_video") {
						mediaType = "video"
					}

					permalink := fmt.Sprintf("https://www.instagram.com/p/%s/", code)
					if productType == "clips" {
						permalink = fmt.Sprintf("https://www.instagram.com/reel/%s/", code)
					}

					timestamp := normalizeUnixTimestamp(firstInt64FromMap(typed, "taken_at", "taken_at_timestamp"))

					items = append(items, SocialFeedItem{
						ID:           id,
						Platform:     "instagram",
						Caption:      caption,
						Permalink:    permalink,
						MediaType:    mediaType,
						MediaURL:     decodeEscapedURL(imageURL),
						ThumbnailURL: decodeEscapedURL(imageURL),
						Timestamp:    timestamp,
					})
					if len(items) >= limit {
						return
					}
				}
			}
			for _, child := range typed {
				walk(child)
				if len(items) >= limit {
					return
				}
			}
		case []interface{}:
			for _, child := range typed {
				walk(child)
				if len(items) >= limit {
					return
				}
			}
		}
	}

	for _, match := range scriptMatches {
		if len(match) != 2 {
			continue
		}
		raw := match[1]
		if !bytesContainsAny(raw, "display_uri", "image_versions2", "display_url", "XIGPolarisMedia") {
			continue
		}
		var parsed interface{}
		if err := json.Unmarshal(raw, &parsed); err != nil {
			continue
		}
		walk(parsed)
		if len(items) >= limit {
			break
		}
	}

	return items
}

func extractInstagramNodeImageURL(node map[string]interface{}) string {
	if direct := firstStringFromMap(node, "display_uri", "display_url", "thumbnail_src", "display_src"); direct != "" {
		return direct
	}
	if iv2 := nestedMap(node, "image_versions2"); len(iv2) > 0 {
		if candidates := sliceValueFromMap(iv2, "candidates"); len(candidates) > 0 {
			if firstCandidate, ok := candidates[0].(map[string]interface{}); ok {
				return firstStringFromMap(firstCandidate, "url")
			}
		}
	}
	return ""
}

func bytesContainsAny(data []byte, needles ...string) bool {
	text := string(data)
	for _, needle := range needles {
		if strings.Contains(text, needle) {
			return true
		}
	}
	return false
}

func collectTikTokItems(root map[string]interface{}) []map[string]interface{} {
	if len(root) == 0 {
		return nil
	}

	items := []map[string]interface{}{}
	seen := map[string]bool{}

	var walk func(interface{})
	walk = func(value interface{}) {
		switch typed := value.(type) {
		case map[string]interface{}:
			if id := firstStringFromMap(typed, "id", "itemId"); id != "" {
				if looksLikeTikTokPost(typed) && !seen[id] {
					seen[id] = true
					items = append(items, typed)
				}
			}
			for _, child := range typed {
				walk(child)
			}
		case []interface{}:
			for _, child := range typed {
				walk(child)
			}
		}
	}

	walk(root)
	return items
}

func extractTikTokItemsFromPayload(payload map[string]interface{}, username string, limit int) []SocialFeedItem {
	candidates := make([]map[string]interface{}, 0)
	seen := map[string]bool{}

	appendCandidate := func(item map[string]interface{}) {
		id := firstStringFromMap(item, "id", "itemId")
		if id == "" || seen[id] || !looksLikeTikTokPost(item) {
			return
		}
		seen[id] = true
		candidates = append(candidates, item)
	}

	appendFromMap := func(root map[string]interface{}) {
		for _, item := range collectTikTokItems(root) {
			appendCandidate(item)
		}
	}

	itemModules := []map[string]interface{}{}
	for _, paths := range [][]string{
		{"__DEFAULT_SCOPE__", "webapp.user-detail", "itemModule"},
		{"__DEFAULT_SCOPE__", "webapp.video-detail", "itemInfo", "itemStruct"},
		{"ItemModule"},
		{"itemModule"},
		{"props", "pageProps", "itemModule"},
	} {
		if module, ok := firstMapPath(payload, paths); ok {
			itemModules = append(itemModules, module)
		}
	}

	for _, module := range itemModules {
		appendFromMap(module)
	}

	for _, paths := range [][]string{
		{"__DEFAULT_SCOPE__", "webapp.user-detail", "itemList"},
		{"ItemList", "user-post", "list"},
		{"itemList"},
		{"props", "pageProps", "itemList"},
	} {
		ids, ok := firstSlicePath(payload, paths)
		if !ok {
			continue
		}
		for _, rawID := range ids {
			id := strings.TrimSpace(fmt.Sprint(rawID))
			if id == "" {
				continue
			}
			for _, module := range itemModules {
				if item, ok := module[id].(map[string]interface{}); ok {
					appendCandidate(item)
					break
				}
			}
		}
	}

	if len(candidates) == 0 {
		appendFromMap(payload)
	}

	items := make([]SocialFeedItem, 0, min(limit, len(candidates)))
	for _, item := range candidates {
		feedItem, ok := buildTikTokFeedItem(item, username)
		if !ok {
			continue
		}
		items = append(items, feedItem)
		if len(items) >= limit {
			break
		}
	}

	return items
}

func looksLikeTikTokPost(item map[string]interface{}) bool {
	if len(item) == 0 {
		return false
	}
	if _, hasVideo := item["video"]; hasVideo {
		return true
	}
	if _, hasImagePost := item["imagePost"]; hasImagePost {
		return true
	}
	if firstStringFromMap(item, "cover", "dynamicCover", "originCover") != "" {
		return true
	}
	if videoMap := nestedMap(item, "video"); len(videoMap) > 0 {
		if firstStringFromMap(videoMap, "cover", "dynamicCover", "originCover", "playAddr") != "" {
			return true
		}
	}
	if imagePostMap := nestedMap(item, "imagePost"); len(imagePostMap) > 0 {
		if len(sliceValueFromMap(imagePostMap, "images")) > 0 {
			return true
		}
	}
	return false
}

func buildTikTokFeedItem(item map[string]interface{}, username string) (SocialFeedItem, bool) {
	id := firstStringFromMap(item, "id", "itemId")
	if id == "" {
		return SocialFeedItem{}, false
	}

	caption := firstStringFromMap(item, "desc", "title")
	createTime := normalizeUnixTimestamp(firstInt64FromMap(item, "createTime"))
	videoMap := nestedMap(item, "video")
	imagePostMap := nestedMap(item, "imagePost")
	coverURL := firstStringFromMap(
		videoMap,
		"cover",
		"dynamicCover",
		"originCover",
		"playAddr",
	)
	if coverURL == "" {
		coverURL = firstStringFromMap(item, "cover", "dynamicCover", "originCover")
	}
	if coverURL == "" {
		if images := sliceValueFromMap(imagePostMap, "images"); len(images) > 0 {
			if firstImage, ok := images[0].(map[string]interface{}); ok {
				coverURL = firstStringFromMap(firstImage, "imageURL", "imageUrl", "displayImageURL")
			}
		}
	}

	mediaType := "video"
	if len(imagePostMap) > 0 {
		mediaType = "image"
	}

	return SocialFeedItem{
		ID:           id,
		Platform:     "tiktok",
		Caption:      caption,
		Permalink:    fmt.Sprintf("https://www.tiktok.com/@%s/video/%s", username, id),
		MediaType:    mediaType,
		MediaURL:     coverURL,
		ThumbnailURL: coverURL,
		Timestamp:    createTime,
	}, true
}

func buildTikTokFeedItemFromYTDLP(entry ytDLPEntry, username string) (SocialFeedItem, bool) {
	id := strings.TrimSpace(entry.ID)
	if id == "" {
		return SocialFeedItem{}, false
	}

	permalink := strings.TrimSpace(entry.URL)
	if permalink == "" {
		permalink = fmt.Sprintf("https://www.tiktok.com/@%s/video/%s", username, id)
	}

	caption := strings.TrimSpace(entry.Description)
	if caption == "" {
		caption = strings.TrimSpace(entry.Title)
	}

	coverURL := pickYTDLPThumbnail(entry.Thumbnails)
	if coverURL == "" {
		return SocialFeedItem{}, false
	}

	return SocialFeedItem{
		ID:           id,
		Platform:     "tiktok",
		Caption:      caption,
		Permalink:    permalink,
		MediaType:    "video",
		MediaURL:     coverURL,
		ThumbnailURL: coverURL,
		Timestamp:    normalizeUnixTimestamp(entry.Timestamp),
	}, true
}

func pickYTDLPThumbnail(thumbnails []ytDLPThumbnailRef) string {
	preferredIDs := []string{"cover", "originCover", "dynamicCover"}
	for _, preferredID := range preferredIDs {
		for _, thumbnail := range thumbnails {
			if strings.EqualFold(strings.TrimSpace(thumbnail.ID), preferredID) && strings.TrimSpace(thumbnail.URL) != "" {
				return strings.TrimSpace(thumbnail.URL)
			}
		}
	}

	for _, thumbnail := range thumbnails {
		if strings.TrimSpace(thumbnail.URL) != "" {
			return strings.TrimSpace(thumbnail.URL)
		}
	}

	return ""
}

func extractTikTokPayload(body []byte) (map[string]interface{}, error) {
	patterns := []*regexp.Regexp{
		regexp.MustCompile(`(?s)<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">\s*(\{.*?\})\s*</script>`),
		regexp.MustCompile(`(?s)<script id="SIGI_STATE" type="application/json">\s*(\{.*?\})\s*</script>`),
		regexp.MustCompile(`(?s)<script id="__NEXT_DATA__" type="application/json">\s*(\{.*?\})\s*</script>`),
	}

	for _, pattern := range patterns {
		matches := pattern.FindSubmatch(body)
		if len(matches) != 2 {
			continue
		}

		var payload map[string]interface{}
		if err := json.Unmarshal(matches[1], &payload); err == nil {
			return payload, nil
		}
	}

	return nil, errors.New("could not extract tiktok public data payload from profile page")
}

func decodeEscapedURL(value string) string {
	value = strings.ReplaceAll(value, `\u0026`, "&")
	value = strings.ReplaceAll(value, `\/`, "/")
	return html.UnescapeString(value)
}

func (s *SocialService) localizeFeedMedia(items []SocialFeedItem) ([]SocialFeedItem, error) {
	if len(items) == 0 {
		return []SocialFeedItem{}, nil
	}

	start := time.Now()
	localized := make([]SocialFeedItem, len(items))
	errs := make([]error, len(items))

	const maxWorkers = 3
	sem := make(chan struct{}, maxWorkers)
	var wg sync.WaitGroup

	for idx, item := range items {
		wg.Add(1)
		go func(i int, it SocialFeedItem) {
			defer wg.Done()
			sem <- struct{}{}
			defer func() { <-sem }()

			origMedia := strings.TrimSpace(it.MediaURL)
			origThumb := strings.TrimSpace(it.ThumbnailURL)

			var localMedia string
			var localThumb string
			var err error

			if origMedia != "" {
				localMedia, err = downloadSocialAsset(it.Platform, it.ID, "media", origMedia)
				if err != nil {
					errs[i] = err
					return
				}
			}

			if origThumb != "" {
				if origThumb == origMedia && localMedia != "" {
					// Reuse the already-downloaded file when media and thumbnail point to the same URL.
					localThumb = localMedia
				} else {
					localThumb, err = downloadSocialAsset(it.Platform, it.ID, "thumb", origThumb)
					if err != nil {
						errs[i] = err
						return
					}
				}
			}

			if localMedia == "" {
				localMedia = localThumb
			}
			if localThumb == "" {
				localThumb = localMedia
			}

			it.MediaURL = localMedia
			it.ThumbnailURL = localThumb
			localized[i] = it
		}(idx, item)
	}

	wg.Wait()
	for _, err := range errs {
		if err != nil {
			return nil, err
		}
	}

	log.Printf("[social-sync] localized platform=%s items=%d elapsed=%s", items[0].Platform, len(localized), time.Since(start).Round(time.Millisecond))
	return localized, nil
}

func downloadSocialAsset(platform, itemID, kind, sourceURL string) (string, error) {
	sourceURL = strings.TrimSpace(sourceURL)
	if sourceURL == "" || !strings.HasPrefix(sourceURL, "http") {
		return sourceURL, nil
	}

	uploadPath := strings.TrimSpace(viper.GetString("upload.path"))
	if uploadPath == "" {
		uploadPath = "./uploads"
	}

	relativeDir := filepath.Join("social", platform)
	targetDir := filepath.Join(uploadPath, relativeDir)
	if err := os.MkdirAll(targetDir, 0755); err != nil {
		return "", err
	}

	hash := fmt.Sprintf("%x", sha1.Sum([]byte(sourceURL)))
	prefix := fmt.Sprintf("%s_%s_%s_%s.", platform, itemID, kind, hash[:12])
	if existing := findExistingLocalSocialAsset(targetDir, prefix); existing != "" {
		return "/" + filepath.ToSlash(filepath.Join("uploads", relativeDir, existing)), nil
	}

	client := &http.Client{Timeout: 45 * time.Second}
	var lastErr error
	const maxAttempts = 2

	for attempt := 1; attempt <= maxAttempts; attempt++ {
		if attempt > 1 {
			time.Sleep(1500 * time.Millisecond)
		}

		req, err := http.NewRequest(http.MethodGet, sourceURL, nil)
		if err != nil {
			return "", err
		}
		req.Header.Set("User-Agent", defaultBrowserUA)
		req.Header.Set("Accept", "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8")
		req.Header.Set("Referer", sourceURL)

		resp, err := client.Do(req)
		if err != nil {
			lastErr = err
			log.Printf("[social-sync] image download attempt %d/%d failed platform=%s id=%s err=%v", attempt, maxAttempts, platform, itemID, err)
			continue
		}

		if resp.StatusCode >= 400 {
			body, _ := io.ReadAll(io.LimitReader(resp.Body, 1024))
			_ = resp.Body.Close()
			lastErr = fmt.Errorf("HTTP %d %s", resp.StatusCode, strings.TrimSpace(string(body)))
			log.Printf("[social-sync] image download attempt %d/%d bad status platform=%s id=%s err=%v", attempt, maxAttempts, platform, itemID, lastErr)
			continue
		}

		data, readErr := io.ReadAll(resp.Body)
		contentType := resp.Header.Get("Content-Type")
		_ = resp.Body.Close()
		if readErr != nil {
			lastErr = readErr
			log.Printf("[social-sync] image read attempt %d/%d failed platform=%s id=%s err=%v", attempt, maxAttempts, platform, itemID, readErr)
			continue
		}
		if len(data) == 0 {
			lastErr = errors.New("empty image payload")
			continue
		}

		ext := inferSocialAssetExtension(sourceURL, contentType, data)
		filename := fmt.Sprintf("%s_%s_%s_%s%s", platform, itemID, kind, hash[:12], ext)
		targetPath := filepath.Join(targetDir, filename)

		if err := os.WriteFile(targetPath, data, 0644); err != nil {
			return "", err
		}

		return "/" + filepath.ToSlash(filepath.Join("uploads", relativeDir, filename)), nil
	}

	// If CDN download transiently timed out, reuse an existing valid local image for the same item if present.
	itemPrefix := fmt.Sprintf("%s_%s_%s_", platform, itemID, kind)
	if fallbackFile := findExistingLocalSocialAsset(targetDir, itemPrefix); fallbackFile != "" {
		log.Printf("[social-sync] image download failed for %s/%s (%v); reusing existing local file %s", platform, itemID, lastErr, fallbackFile)
		return "/" + filepath.ToSlash(filepath.Join("uploads", relativeDir, fallbackFile)), nil
	}

	return "", fmt.Errorf("download social image %s/%s failed after %d attempts: %w", platform, itemID, maxAttempts, lastErr)
}

func findExistingLocalSocialAsset(targetDir, prefix string) string {
	entries, err := os.ReadDir(targetDir)
	if err != nil {
		return ""
	}
	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		name := entry.Name()
		if !strings.HasPrefix(name, prefix) || !isAllowedBundleImageExt(filepath.Ext(name)) {
			continue
		}
		if info, err := entry.Info(); err == nil && info.Size() > 0 {
			return name
		}
	}
	return ""
}

func inferSocialAssetExtension(sourceURL, contentType string, data ...[]byte) string {
	if parsed, err := url.Parse(sourceURL); err == nil {
		ext := strings.ToLower(strings.TrimSpace(filepath.Ext(parsed.Path)))
		if isAllowedBundleImageExt(ext) {
			return ext
		}
	}

	if ext := extensionForImageMIME(contentType); ext != "" {
		return ext
	}

	if len(data) > 0 && len(data[0]) > 0 {
		detected := http.DetectContentType(data[0])
		if ext := extensionForImageMIME(detected); ext != "" {
			return ext
		}
	}

	return ".jpg"
}

func extensionForImageMIME(contentType string) string {
	mediaType := strings.ToLower(strings.TrimSpace(strings.Split(contentType, ";")[0]))
	switch mediaType {
	case "image/jpeg", "image/jpg":
		return ".jpg"
	case "image/png":
		return ".png"
	case "image/webp":
		return ".webp"
	case "image/gif":
		return ".gif"
	case "image/avif":
		return ".avif"
	}

	if mediaType != "" {
		if exts, err := mime.ExtensionsByType(mediaType); err == nil {
			for _, ext := range exts {
				if isAllowedBundleImageExt(ext) {
					return ext
				}
			}
		}
	}
	return ""
}

func firstStringFromMap(root map[string]interface{}, keys ...string) string {
	for _, key := range keys {
		if value := stringValueFromMap(root, key); value != "" {
			return value
		}
	}
	return ""
}

func stringValueFromMap(root map[string]interface{}, key string) string {
	if root == nil {
		return ""
	}

	switch value := root[key].(type) {
	case string:
		return strings.TrimSpace(value)
	case json.Number:
		return value.String()
	case float64:
		if value == 0 {
			return ""
		}
		return strconv.FormatInt(int64(value), 10)
	}
	return ""
}

func firstInt64FromMap(root map[string]interface{}, keys ...string) int64 {
	for _, key := range keys {
		if value := int64ValueFromMap(root, key); value > 0 {
			return value
		}
	}
	return 0
}

func int64ValueFromMap(root map[string]interface{}, key string) int64 {
	if root == nil {
		return 0
	}

	switch value := root[key].(type) {
	case float64:
		return int64(value)
	case int64:
		return value
	case string:
		parsed, err := strconv.ParseInt(strings.TrimSpace(value), 10, 64)
		if err == nil {
			return parsed
		}
	case json.Number:
		parsed, err := value.Int64()
		if err == nil {
			return parsed
		}
	}
	return 0
}

func boolValueFromMap(root map[string]interface{}, key string) bool {
	if root == nil {
		return false
	}
	value, _ := root[key].(bool)
	return value
}

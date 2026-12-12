package service

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path"
	"path/filepath"
	"strings"
	"time"

	"github.com/spf13/viper"
)

const (
	socialBundleVersion          = 1
	socialBundleManifestFilename = "manifest.json"
	socialBundleMaxFiles         = 200
	socialBundleMaxFileBytes     = 20 << 20  // 20 MiB per asset
	socialBundleMaxTotalBytes    = 100 << 20 // 100 MiB total uncompressed
	siteSettingsKey              = "site_settings"
)

type SocialBundlePlatformSettings struct {
	Username   string `json:"username"`
	ProfileURL string `json:"profile_url"`
	PostLimit  int    `json:"post_limit"`
}

type SocialBundleSettings struct {
	Instagram SocialBundlePlatformSettings `json:"instagram"`
	TikTok    SocialBundlePlatformSettings `json:"tiktok"`
}

type SocialBundleFeed struct {
	Instagram []SocialFeedItem `json:"instagram"`
	TikTok    []SocialFeedItem `json:"tiktok"`
}

type SocialBundleManifest struct {
	Version    int                  `json:"version"`
	ExportedAt string               `json:"exported_at"`
	Scope      string               `json:"scope"`
	Settings   SocialBundleSettings `json:"settings"`
	Feed       SocialBundleFeed     `json:"feed"`
}

type SocialBundleImportResult struct {
	Scope             string `json:"scope"`
	InstagramCount    int    `json:"instagram_count"`
	TikTokCount       int    `json:"tiktok_count"`
	AssetsImported    int    `json:"assets_imported"`
	RemovedOldAssets  int    `json:"removed_old_assets"`
	FooterLinksSynced bool   `json:"footer_links_synced"`
}

type socialConfigStore interface {
	ReadJSON(key string, dest interface{}) error
	WriteJSON(key string, value interface{}) error
}

type dbSocialConfigStore struct {
	svc *SocialService
}

func (d dbSocialConfigStore) ReadJSON(key string, dest interface{}) error {
	return d.svc.readConfigJSON(key, dest)
}

func (d dbSocialConfigStore) WriteJSON(key string, value interface{}) error {
	return d.svc.writeConfigJSON(key, value)
}

func resolveUploadRoot() string {
	uploadPath := strings.TrimSpace(viper.GetString("upload.path"))
	if uploadPath == "" {
		uploadPath = "./uploads"
	}
	return uploadPath
}

func normalizeBundleScope(scope string) (string, error) {
	cleaned := strings.ToLower(strings.TrimSpace(scope))
	if cleaned == "" {
		return "all", nil
	}
	switch cleaned {
	case "all", "instagram", "tiktok":
		return cleaned, nil
	default:
		return "", fmt.Errorf("unsupported bundle scope %q; expected all, instagram, or tiktok", scope)
	}
}

func platformsForScope(scope string) []string {
	switch scope {
	case "instagram":
		return []string{"instagram"}
	case "tiktok":
		return []string{"tiktok"}
	default:
		return []string{"instagram", "tiktok"}
	}
}

func isAllowedBundleImageExt(ext string) bool {
	switch strings.ToLower(strings.TrimSpace(ext)) {
	case ".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif":
		return true
	default:
		return false
	}
}

// ExportBundle exports the current database social settings, feed cache, and local social images into a zip archive.
func (s *SocialService) ExportBundle(scope string) ([]byte, string, error) {
	return s.exportBundleWithStore(scope, resolveUploadRoot(), dbSocialConfigStore{svc: s})
}

func (s *SocialService) exportBundleWithStore(scope, uploadRoot string, store socialConfigStore) ([]byte, string, error) {
	normalizedScope, err := normalizeBundleScope(scope)
	if err != nil {
		return nil, "", err
	}

	settings := &SocialAdminSettings{}
	_ = store.ReadJSON(socialSettingsKey, settings)

	cache := &SocialFeedCache{}
	_ = store.ReadJSON(socialFeedKey, cache)

	bundleBytes, err := BuildSocialBundleArchive(normalizedScope, settings, cache, uploadRoot)
	if err != nil {
		return nil, "", err
	}

	filename := fmt.Sprintf("tour-janet-social-%s-%s.zip", normalizedScope, time.Now().UTC().Format("20060102-150405"))
	return bundleBytes, filename, nil
}

// FetchAndExportBundle fetches live data from Instagram/TikTok using the provided settings
// (without touching the database) and packs the result into a portable zip bundle.
func (s *SocialService) FetchAndExportBundle(scope string, settings *SocialAdminSettings) ([]byte, *SocialBundleManifest, error) {
	normalizedScope, err := normalizeBundleScope(scope)
	if err != nil {
		return nil, nil, err
	}
	if settings == nil {
		return nil, nil, errors.New("social settings are required")
	}

	workingSettings := *settings
	s.normalizeSettings(&workingSettings)

	tmpRoot, err := os.MkdirTemp("", "tour-janet-social-export-*")
	if err != nil {
		return nil, nil, fmt.Errorf("create temp dir: %w", err)
	}
	defer os.RemoveAll(tmpRoot)

	prevUploadPath := viper.GetString("upload.path")
	viper.Set("upload.path", tmpRoot)
	defer viper.Set("upload.path", prevUploadPath)

	cache := &SocialFeedCache{
		Instagram: []SocialFeedItem{},
		TikTok:    []SocialFeedItem{},
	}

	for _, platform := range platformsForScope(normalizedScope) {
		switch platform {
		case "instagram":
			if !isPlatformConfigured(workingSettings.Instagram) {
				if normalizedScope == "instagram" {
					return nil, nil, errors.New("instagram profile url or username is required")
				}
				continue
			}
			items, syncErr := s.syncInstagram(workingSettings.Instagram)
			if syncErr != nil {
				return nil, nil, fmt.Errorf("instagram fetch failed: %w", syncErr)
			}
			cache.Instagram = items
		case "tiktok":
			if !isPlatformConfigured(workingSettings.TikTok) {
				if normalizedScope == "tiktok" {
					return nil, nil, errors.New("tiktok profile url or username is required")
				}
				continue
			}
			items, syncErr := s.syncTikTok(workingSettings.TikTok)
			if syncErr != nil {
				return nil, nil, fmt.Errorf("tiktok fetch failed: %w", syncErr)
			}
			cache.TikTok = items
		}
	}

	bundleBytes, err := BuildSocialBundleArchive(normalizedScope, &workingSettings, cache, tmpRoot)
	if err != nil {
		return nil, nil, err
	}

	manifest, _, err := parseAndValidateBundle(bundleBytes)
	if err != nil {
		return nil, nil, err
	}
	return bundleBytes, manifest, nil
}

// BuildSocialBundleArchive constructs a self-contained zip archive from settings, feed cache, and local uploads.
func BuildSocialBundleArchive(scope string, settings *SocialAdminSettings, cache *SocialFeedCache, uploadRoot string) ([]byte, error) {
	normalizedScope, err := normalizeBundleScope(scope)
	if err != nil {
		return nil, err
	}
	if settings == nil {
		settings = &SocialAdminSettings{}
	}
	if cache == nil {
		cache = &SocialFeedCache{}
	}

	manifest := SocialBundleManifest{
		Version:    socialBundleVersion,
		ExportedAt: time.Now().UTC().Format(time.RFC3339),
		Scope:      normalizedScope,
		Feed: SocialBundleFeed{
			Instagram: []SocialFeedItem{},
			TikTok:    []SocialFeedItem{},
		},
	}

	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	packedAssets := map[string]bool{}

	packLocalAsset := func(platform, assetURL string) (string, error) {
		trimmed := strings.TrimSpace(assetURL)
		if trimmed == "" {
			return "", nil
		}
		if !strings.HasPrefix(trimmed, "/uploads/") {
			return trimmed, nil
		}

		relFromUploads := strings.TrimPrefix(trimmed, "/uploads/")
		cleanRel := filepath.Clean(filepath.FromSlash(relFromUploads))
		if cleanRel == "." || strings.HasPrefix(cleanRel, "..") || filepath.IsAbs(cleanRel) {
			return "", fmt.Errorf("invalid local upload path %q", trimmed)
		}

		diskPath := filepath.Join(uploadRoot, cleanRel)
		data, err := os.ReadFile(diskPath)
		if err != nil {
			return "", fmt.Errorf("read local asset %s: %w", trimmed, err)
		}

		baseName := filepath.Base(cleanRel)
		ext := filepath.Ext(baseName)
		if !isAllowedBundleImageExt(ext) {
			// Normalize legacy non-standard extensions (e.g. TikTok CDN ".image") by sniffing real image bytes.
			inferred := inferSocialAssetExtension("", "", data)
			if !isAllowedBundleImageExt(inferred) {
				return "", fmt.Errorf("unsupported asset extension for %q", baseName)
			}
			baseName = strings.TrimSuffix(baseName, ext) + inferred
		}

		bundleRelPath := path.Join("assets", platform, baseName)
		if !packedAssets[bundleRelPath] {
			w, err := zw.Create(bundleRelPath)
			if err != nil {
				return "", fmt.Errorf("create zip entry %s: %w", bundleRelPath, err)
			}
			if _, err := w.Write(data); err != nil {
				return "", fmt.Errorf("write zip entry %s: %w", bundleRelPath, err)
			}
			packedAssets[bundleRelPath] = true
		}

		return bundleRelPath, nil
	}

	packPlatformItems := func(platform string, source []SocialFeedItem) ([]SocialFeedItem, error) {
		out := make([]SocialFeedItem, 0, len(source))
		for _, item := range source {
			cloned := item
			cloned.Platform = platform

			mediaURL, err := packLocalAsset(platform, cloned.MediaURL)
			if err != nil {
				return nil, err
			}
			thumbURL, err := packLocalAsset(platform, cloned.ThumbnailURL)
			if err != nil {
				return nil, err
			}
			if mediaURL == "" {
				mediaURL = thumbURL
			}
			if thumbURL == "" {
				thumbURL = mediaURL
			}
			cloned.MediaURL = mediaURL
			cloned.ThumbnailURL = thumbURL
			out = append(out, cloned)
		}
		return out, nil
	}

	for _, platform := range platformsForScope(normalizedScope) {
		switch platform {
		case "instagram":
			manifest.Settings.Instagram = SocialBundlePlatformSettings{
				Username:   normalizePlatformUsername("instagram", settings.Instagram.ProfileURL, settings.Instagram.Username),
				ProfileURL: strings.TrimSpace(settings.Instagram.ProfileURL),
				PostLimit:  sanitizePostLimit(settings.Instagram.PostLimit),
			}
			items, err := packPlatformItems("instagram", cache.Instagram)
			if err != nil {
				_ = zw.Close()
				return nil, err
			}
			manifest.Feed.Instagram = items
		case "tiktok":
			manifest.Settings.TikTok = SocialBundlePlatformSettings{
				Username:   normalizePlatformUsername("tiktok", settings.TikTok.ProfileURL, settings.TikTok.Username),
				ProfileURL: strings.TrimSpace(settings.TikTok.ProfileURL),
				PostLimit:  sanitizePostLimit(settings.TikTok.PostLimit),
			}
			items, err := packPlatformItems("tiktok", cache.TikTok)
			if err != nil {
				_ = zw.Close()
				return nil, err
			}
			manifest.Feed.TikTok = items
		}
	}

	manifestJSON, err := json.MarshalIndent(manifest, "", "  ")
	if err != nil {
		_ = zw.Close()
		return nil, fmt.Errorf("marshal manifest: %w", err)
	}

	mw, err := zw.Create(socialBundleManifestFilename)
	if err != nil {
		_ = zw.Close()
		return nil, fmt.Errorf("create manifest entry: %w", err)
	}
	if _, err := mw.Write(manifestJSON); err != nil {
		_ = zw.Close()
		return nil, fmt.Errorf("write manifest entry: %w", err)
	}

	if err := zw.Close(); err != nil {
		return nil, fmt.Errorf("finalize zip: %w", err)
	}

	return buf.Bytes(), nil
}

// ImportBundle validates a zip bundle, removes all obsolete images/records for the bundle's scope,
// writes the imported images and social feed cache, updates social_settings (preserving server secrets),
// and syncs non-empty profile URLs to site_settings Footer links.
func (s *SocialService) ImportBundle(zipBytes []byte) (*SocialBundleImportResult, error) {
	return s.importBundleWithStore(zipBytes, resolveUploadRoot(), dbSocialConfigStore{svc: s})
}

func (s *SocialService) importBundleWithStore(zipBytes []byte, uploadRoot string, store socialConfigStore) (*SocialBundleImportResult, error) {
	manifest, assetsByPlatform, err := parseAndValidateBundle(zipBytes)
	if err != nil {
		return nil, err
	}

	targetPlatforms := platformsForScope(manifest.Scope)

	// Load existing cache & settings before mutating files so we know what existed.
	cache := &SocialFeedCache{}
	_ = store.ReadJSON(socialFeedKey, cache)

	settings := &SocialAdminSettings{}
	_ = store.ReadJSON(socialSettingsKey, settings)

	// Replace disk assets cleanly per platform (staging -> swap -> cleanup old files).
	removedOldAssets := 0
	assetsImported := 0

	socialBaseDir := filepath.Join(uploadRoot, "social")
	if err := os.MkdirAll(socialBaseDir, 0755); err != nil {
		return nil, fmt.Errorf("prepare social upload directory: %w", err)
	}

	for _, platform := range targetPlatforms {
		platformAssets := assetsByPlatform[platform]
		targetDir := filepath.Join(socialBaseDir, platform)

		stagingDir, err := os.MkdirTemp(socialBaseDir, "."+platform+"-import-*")
		if err != nil {
			return nil, fmt.Errorf("create staging directory for %s: %w", platform, err)
		}

		writeFailed := false
		for filename, content := range platformAssets {
			destPath := filepath.Join(stagingDir, filename)
			if err := os.WriteFile(destPath, content, 0644); err != nil {
				writeFailed = true
				_ = os.RemoveAll(stagingDir)
				return nil, fmt.Errorf("write imported asset %s/%s: %w", platform, filename, err)
			}
			assetsImported++
		}
		if writeFailed {
			_ = os.RemoveAll(stagingDir)
			return nil, errors.New("failed to stage imported assets")
		}

		// Count existing files in targetDir before removing them.
		removedOldAssets += countRegularFiles(targetDir)

		if err := os.RemoveAll(targetDir); err != nil {
			_ = os.RemoveAll(stagingDir)
			return nil, fmt.Errorf("remove obsolete assets for %s: %w", platform, err)
		}
		if err := os.Rename(stagingDir, targetDir); err != nil {
			_ = os.RemoveAll(stagingDir)
			return nil, fmt.Errorf("activate imported assets for %s: %w", platform, err)
		}
		if err := os.Chmod(targetDir, 0755); err != nil {
			// Best-effort permission normalization; do not abort after swap.
			_ = err
		}
	}

	// Update feed cache (full overwrite for targeted platforms).
	for _, platform := range targetPlatforms {
		switch platform {
		case "instagram":
			cache.Instagram = ensureNonNilFeedSlice(manifest.Feed.Instagram)
		case "tiktok":
			cache.TikTok = ensureNonNilFeedSlice(manifest.Feed.TikTok)
		}
	}
	cache.LastPlatform = manifest.Scope
	cache.LastSyncAt = time.Now().UTC().Format(time.RFC3339)
	if manifest.Scope == "all" || strings.HasPrefix(cache.LastError, manifest.Scope+":") || strings.HasPrefix(cache.LastError, "all:") {
		cache.LastError = ""
	}
	if err := store.WriteJSON(socialFeedKey, cache); err != nil {
		return nil, fmt.Errorf("save social_feed_cache: %w", err)
	}

	// Update social_settings (profile URL, username, post limit; preserve server secrets).
	for _, platform := range targetPlatforms {
		switch platform {
		case "instagram":
			if p := strings.TrimSpace(manifest.Settings.Instagram.ProfileURL); p != "" {
				settings.Instagram.ProfileURL = p
			}
			if u := strings.TrimSpace(manifest.Settings.Instagram.Username); u != "" {
				settings.Instagram.Username = u
			}
			if manifest.Settings.Instagram.PostLimit > 0 {
				settings.Instagram.PostLimit = sanitizePostLimit(manifest.Settings.Instagram.PostLimit)
			}
		case "tiktok":
			if p := strings.TrimSpace(manifest.Settings.TikTok.ProfileURL); p != "" {
				settings.TikTok.ProfileURL = p
			}
			if u := strings.TrimSpace(manifest.Settings.TikTok.Username); u != "" {
				settings.TikTok.Username = u
			}
			if manifest.Settings.TikTok.PostLimit > 0 {
				settings.TikTok.PostLimit = sanitizePostLimit(manifest.Settings.TikTok.PostLimit)
			}
		}
	}
	s.normalizeSettings(settings)
	if err := store.WriteJSON(socialSettingsKey, settings); err != nil {
		return nil, fmt.Errorf("save social_settings: %w", err)
	}

	// Sync non-empty Profile URLs to site_settings Footer links.
	footerLinksSynced, err := syncFooterSocialLinks(store, targetPlatforms, manifest.Settings)
	if err != nil {
		return nil, fmt.Errorf("sync footer social links: %w", err)
	}

	return &SocialBundleImportResult{
		Scope:             manifest.Scope,
		InstagramCount:    len(cache.Instagram),
		TikTokCount:       len(cache.TikTok),
		AssetsImported:    assetsImported,
		RemovedOldAssets:  removedOldAssets,
		FooterLinksSynced: footerLinksSynced,
	}, nil
}

func syncFooterSocialLinks(store socialConfigStore, targetPlatforms []string, bundleSettings SocialBundleSettings) (bool, error) {
	updates := map[string]string{}
	for _, platform := range targetPlatforms {
		switch platform {
		case "instagram":
			if p := strings.TrimSpace(bundleSettings.Instagram.ProfileURL); p != "" {
				updates["social_instagram"] = p
			}
		case "tiktok":
			if p := strings.TrimSpace(bundleSettings.TikTok.ProfileURL); p != "" {
				updates["social_tiktok"] = p
			}
		}
	}
	if len(updates) == 0 {
		return false, nil
	}

	siteSettings := map[string]interface{}{}
	_ = store.ReadJSON(siteSettingsKey, &siteSettings)
	if siteSettings == nil {
		siteSettings = map[string]interface{}{}
	}

	for key, value := range updates {
		siteSettings[key] = value
	}

	if err := store.WriteJSON(siteSettingsKey, siteSettings); err != nil {
		return false, err
	}
	return true, nil
}

func parseAndValidateBundle(zipBytes []byte) (*SocialBundleManifest, map[string]map[string][]byte, error) {
	if len(zipBytes) == 0 {
		return nil, nil, errors.New("bundle file is empty")
	}

	zr, err := zip.NewReader(bytes.NewReader(zipBytes), int64(len(zipBytes)))
	if err != nil {
		return nil, nil, fmt.Errorf("invalid zip archive: %w", err)
	}
	if len(zr.File) == 0 {
		return nil, nil, errors.New("zip archive contains no files")
	}
	if len(zr.File) > socialBundleMaxFiles {
		return nil, nil, fmt.Errorf("zip archive contains too many files (max %d)", socialBundleMaxFiles)
	}

	entries := make(map[string][]byte, len(zr.File))
	var totalBytes int64
	for _, f := range zr.File {
		if f.FileInfo().IsDir() {
			continue
		}
		cleanName := path.Clean(strings.ReplaceAll(f.Name, "\\", "/"))
		if cleanName == "." || strings.HasPrefix(cleanName, "/") || strings.HasPrefix(cleanName, "../") || strings.Contains(cleanName, "/../") {
			return nil, nil, fmt.Errorf("unsafe zip entry path %q", f.Name)
		}

		rc, err := f.Open()
		if err != nil {
			return nil, nil, fmt.Errorf("open zip entry %s: %w", cleanName, err)
		}
		data, readErr := io.ReadAll(io.LimitReader(rc, socialBundleMaxFileBytes+1))
		_ = rc.Close()
		if readErr != nil {
			return nil, nil, fmt.Errorf("read zip entry %s: %w", cleanName, readErr)
		}
		if int64(len(data)) > socialBundleMaxFileBytes {
			return nil, nil, fmt.Errorf("zip entry %s exceeds maximum file size", cleanName)
		}
		totalBytes += int64(len(data))
		if totalBytes > socialBundleMaxTotalBytes {
			return nil, nil, errors.New("zip archive uncompressed size exceeds limit")
		}
		entries[cleanName] = data
	}

	manifestRaw, ok := entries[socialBundleManifestFilename]
	if !ok {
		return nil, nil, errors.New("bundle is missing manifest.json")
	}

	var manifest SocialBundleManifest
	if err := json.Unmarshal(manifestRaw, &manifest); err != nil {
		return nil, nil, fmt.Errorf("invalid manifest.json: %w", err)
	}
	if manifest.Version != socialBundleVersion {
		return nil, nil, fmt.Errorf("unsupported bundle version %d", manifest.Version)
	}

	normalizedScope, err := normalizeBundleScope(manifest.Scope)
	if err != nil {
		return nil, nil, err
	}
	manifest.Scope = normalizedScope

	assetsByPlatform := map[string]map[string][]byte{
		"instagram": {},
		"tiktok":    {},
	}

	resolveItemAsset := func(platform, rawRef string) (string, error) {
		ref := strings.TrimSpace(rawRef)
		if ref == "" {
			return "", nil
		}
		if strings.HasPrefix(ref, "http://") || strings.HasPrefix(ref, "https://") {
			return ref, nil
		}
		cleanRef := path.Clean(strings.ReplaceAll(ref, "\\", "/"))
		expectedPrefix := "assets/" + platform + "/"
		if !strings.HasPrefix(cleanRef, expectedPrefix) {
			return "", fmt.Errorf("invalid asset reference %q for platform %s", rawRef, platform)
		}

		filename := path.Base(cleanRef)
		if filename == "" || filename == "." || filename == ".." || strings.Contains(filename, "/") || strings.Contains(filename, "\\") {
			return "", fmt.Errorf("invalid asset filename %q", rawRef)
		}
		if !isAllowedBundleImageExt(filepath.Ext(filename)) {
			return "", fmt.Errorf("disallowed image extension in %q", rawRef)
		}

		data, exists := entries[cleanRef]
		if !exists || len(data) == 0 {
			return "", fmt.Errorf("referenced asset %q is missing or empty in bundle", cleanRef)
		}

		assetsByPlatform[platform][filename] = data
		return "/" + path.Join("uploads", "social", platform, filename), nil
	}

	validatePlatformItems := func(platform string, items []SocialFeedItem) ([]SocialFeedItem, error) {
		result := make([]SocialFeedItem, 0, len(items))
		for _, item := range items {
			cloned := item
			cloned.Platform = platform

			mediaURL, err := resolveItemAsset(platform, cloned.MediaURL)
			if err != nil {
				return nil, err
			}
			thumbURL, err := resolveItemAsset(platform, cloned.ThumbnailURL)
			if err != nil {
				return nil, err
			}
			if mediaURL == "" {
				mediaURL = thumbURL
			}
			if thumbURL == "" {
				thumbURL = mediaURL
			}
			cloned.MediaURL = mediaURL
			cloned.ThumbnailURL = thumbURL
			result = append(result, cloned)
		}
		return result, nil
	}

	for _, platform := range platformsForScope(manifest.Scope) {
		switch platform {
		case "instagram":
			items, err := validatePlatformItems("instagram", manifest.Feed.Instagram)
			if err != nil {
				return nil, nil, err
			}
			manifest.Feed.Instagram = items
		case "tiktok":
			items, err := validatePlatformItems("tiktok", manifest.Feed.TikTok)
			if err != nil {
				return nil, nil, err
			}
			manifest.Feed.TikTok = items
		}
	}

	return &manifest, assetsByPlatform, nil
}

func countRegularFiles(dir string) int {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return 0
	}
	count := 0
	for _, entry := range entries {
		if !entry.IsDir() {
			count++
		}
	}
	return count
}

func ensureNonNilFeedSlice(items []SocialFeedItem) []SocialFeedItem {
	if items == nil {
		return []SocialFeedItem{}
	}
	return items
}

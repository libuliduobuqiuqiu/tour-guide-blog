package handlers

import (
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"strings"
	"time"
	"tour-guide-blog-backend/internal/service"

	"github.com/gin-gonic/gin"
)

func GetSocialFeed(c *gin.Context) {
	feed, err := service.Social.GetPublicFeed()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, feed)
}

func ProxySocialImage(c *gin.Context) {
	rawURL := strings.TrimSpace(c.Query("url"))
	if rawURL == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "url is required"})
		return
	}

	parsed, err := url.Parse(rawURL)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") || parsed.Host == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid image url"})
		return
	}
	if !isAllowedSocialImageHost(parsed.Hostname()) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "image host is not allowed"})
		return
	}

	req, err := http.NewRequest(http.MethodGet, rawURL, nil)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36")
	req.Header.Set("Referer", rawURL)
	req.Header.Set("Accept", "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8")

	client := &http.Client{Timeout: 20 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": err.Error()})
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 400 {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 2048))
		c.JSON(http.StatusBadGateway, gin.H{"error": "image proxy failed", "status": resp.StatusCode, "detail": strings.TrimSpace(string(body))})
		return
	}

	contentType := resp.Header.Get("Content-Type")
	if contentType == "" {
		contentType = "image/jpeg"
	}

	c.Header("Cache-Control", "public, max-age=3600")
	c.DataFromReader(http.StatusOK, resp.ContentLength, contentType, resp.Body, nil)
}

func isAllowedSocialImageHost(host string) bool {
	host = strings.ToLower(strings.TrimSpace(host))
	if host == "" {
		return false
	}
	if host == "localhost" || strings.HasSuffix(host, ".local") {
		return false
	}

	if ip := net.ParseIP(host); ip != nil {
		return !isPrivateIP(ip)
	}

	allowedSuffixes := []string{
		"cdninstagram.com",
		"fbcdn.net",
		"fna.fbcdn.net",
		"instagram.com",
		"cdn-tiktok.com",
		"tiktokcdn.com",
		"muscdn.com",
		"ibytedtos.com",
		"byteimg.com",
		"byteoversea.com",
	}
	for _, suffix := range allowedSuffixes {
		if host == suffix || strings.HasSuffix(host, "."+suffix) {
			return true
		}
	}

	return false
}

func isPrivateIP(ip net.IP) bool {
	return ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalMulticast() || ip.IsLinkLocalUnicast()
}

func GetSocialSettings(c *gin.Context) {
	settings, err := service.Social.GetAdminSettings()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, settings)
}

func UpdateSocialSettings(c *gin.Context) {
	var req service.SocialAdminSettings
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := service.Social.UpdateAdminSettings(&req); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Social settings updated"})
}

func GetSocialStatus(c *gin.Context) {
	status, err := service.Social.GetStatus()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, status)
}

func SyncSocialFeed(c *gin.Context) {
	var req struct {
		Platform string `json:"platform"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if req.Platform == "" {
		req.Platform = "all"
	}

	if err := service.Social.Sync(req.Platform); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Social feed synced"})
}

const maxSocialBundleUploadBytes = 100 << 20 // 100 MiB

func ExportSocialBundle(c *gin.Context) {
	scope := strings.TrimSpace(c.DefaultQuery("scope", "all"))
	bundleBytes, filename, err := service.Social.ExportBundle(scope)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.Header("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, filename))
	c.Header("Cache-Control", "no-store")
	c.Data(http.StatusOK, "application/zip", bundleBytes)
}

func ImportSocialBundle(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxSocialBundleUploadBytes)

	fileHeader, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "bundle zip file is required"})
		return
	}
	if fileHeader.Size <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "bundle zip file is empty"})
		return
	}
	if fileHeader.Size > maxSocialBundleUploadBytes {
		c.JSON(http.StatusBadRequest, gin.H{"error": "bundle zip file exceeds 100MB limit"})
		return
	}

	file, err := fileHeader.Open()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "failed to open uploaded bundle"})
		return
	}
	defer file.Close()

	zipBytes, err := io.ReadAll(io.LimitReader(file, maxSocialBundleUploadBytes+1))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "failed to read uploaded bundle"})
		return
	}
	if len(zipBytes) > maxSocialBundleUploadBytes {
		c.JSON(http.StatusBadRequest, gin.H{"error": "bundle zip file exceeds 100MB limit"})
		return
	}

	result, err := service.Social.ImportBundle(zipBytes)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	status, _ := service.Social.GetStatus()
	settings, _ := service.Social.GetAdminSettings()

	c.JSON(http.StatusOK, gin.H{
		"message":  "Social bundle imported and overwritten successfully",
		"result":   result,
		"status":   status,
		"settings": settings,
	})
}

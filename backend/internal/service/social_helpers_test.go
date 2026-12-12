package service

import "testing"

func TestSanitizePostLimit(t *testing.T) {
	tests := []struct {
		name  string
		input int
		want  int
	}{
		{name: "default when zero", input: 0, want: 12},
		{name: "cap upper bound", input: 40, want: 24},
		{name: "keep valid", input: 8, want: 8},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := sanitizePostLimit(tt.input); got != tt.want {
				t.Fatalf("sanitizePostLimit(%d)=%d, want %d", tt.input, got, tt.want)
			}
		})
	}
}

func TestNormalizePlatformUsername(t *testing.T) {
	tests := []struct {
		name     string
		platform string
		url      string
		fallback string
		want     string
	}{
		{name: "instagram from url", platform: "instagram", url: "https://www.instagram.com/test_user/", fallback: "abc", want: "test_user"},
		{name: "tiktok from url", platform: "tiktok", url: "https://www.tiktok.com/@test_user", fallback: "abc", want: "test_user"},
		{name: "fallback when invalid url", platform: "instagram", url: "://bad", fallback: "@fallback", want: "fallback"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := normalizePlatformUsername(tt.platform, tt.url, tt.fallback); got != tt.want {
				t.Fatalf("normalizePlatformUsername()=%q, want %q", got, tt.want)
			}
		})
	}
}

func TestSelectPlatformError(t *testing.T) {
	cache := &SocialFeedCache{LastError: "instagram: failed to fetch"}
	if got := selectPlatformError(cache, "instagram"); got != "failed to fetch" {
		t.Fatalf("unexpected platform error: %q", got)
	}
	if got := selectPlatformError(cache, "tiktok"); got != "" {
		t.Fatalf("expected empty error for different platform, got %q", got)
	}
}

func TestBuildTikTokFeedItemFromYTDLP(t *testing.T) {
	entry := ytDLPEntry{
		ID:          "123",
		URL:         "https://www.tiktok.com/@u/video/123",
		Title:       "Title",
		Description: "Desc",
		Timestamp:   1710000000,
		Thumbnails:  []ytDLPThumbnailRef{{ID: "cover", URL: "https://img/cover.jpg"}},
	}

	item, ok := buildTikTokFeedItemFromYTDLP(entry, "u")
	if !ok {
		t.Fatal("expected item to be built")
	}
	if item.ID != "123" || item.ThumbnailURL == "" || item.MediaURL == "" {
		t.Fatalf("unexpected item: %#v", item)
	}
}

func TestExtractInstagramPolarisItemsFromHTML(t *testing.T) {
	sampleHTML := []byte(`<html><body><script type="application/json">{"require":[["RelayPrefetchedStreamCache","next",[],["key",{"__bbox":{"result":{"data":{"xdt_api__v1__feed__user_timeline_graphql_connection":{"edges":[{"node":{"__isXIGPolarisMedia":"XIGPolarisMedia","id":"POLARIS_4041852160498678253","pk":"4041852160498678253","code":"DgXiyAVKznt","media_type":2,"product_type":"clips","caption":{"text":"Guangzhou layover tour"},"display_uri":"https:\/\/scontent.cdninstagram.com\/v\/photo1.jpg?a=1\u0026b=2"}}]}}}}}]]]}</script></body></html>`)

	items := extractInstagramItemsFromHTML(sampleHTML, "tourguide.janet", 12)
	if len(items) != 1 {
		t.Fatalf("expected 1 polaris item, got %d", len(items))
	}
	if items[0].ID != "4041852160498678253" || items[0].Permalink != "https://www.instagram.com/reel/DgXiyAVKznt/" || items[0].MediaType != "video" || items[0].Caption != "Guangzhou layover tour" || items[0].MediaURL != "https://scontent.cdninstagram.com/v/photo1.jpg?a=1&b=2" {
		t.Fatalf("unexpected polaris item: %+v", items[0])
	}
}

func TestInferSocialAssetExtensionHandlesTikTokImageSuffix(t *testing.T) {
	jpegHeader := []byte{0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 'J', 'F', 'I', 'F'}
	if got := inferSocialAssetExtension("https://p16-sign.tiktokcdn.com/tplv-origin.image?x=1", "application/octet-stream", jpegHeader); got != ".jpg" {
		t.Fatalf("expected .jpg for tiktok .image jpeg payload, got %q", got)
	}
	if got := inferSocialAssetExtension("https://p16-sign.tiktokcdn.com/tplv-origin.image", "image/webp"); got != ".webp" {
		t.Fatalf("expected .webp from content-type, got %q", got)
	}
}

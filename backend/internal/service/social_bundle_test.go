package service

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

type memoryConfigStore struct {
	data map[string][]byte
}

func newMemoryConfigStore() *memoryConfigStore {
	return &memoryConfigStore{data: map[string][]byte{}}
}

func (m *memoryConfigStore) ReadJSON(key string, dest interface{}) error {
	raw, ok := m.data[key]
	if !ok {
		return errors.New("not found")
	}
	return json.Unmarshal(raw, dest)
}

func (m *memoryConfigStore) WriteJSON(key string, value interface{}) error {
	raw, err := json.Marshal(value)
	if err != nil {
		return err
	}
	m.data[key] = raw
	return nil
}

func TestSocialBundleExportAndFullOverwriteImport(t *testing.T) {
	// 1. Source environment: has synced IG + TikTok data, local images, and secrets that must NOT be leaked.
	srcUploads := t.TempDir()
	igDir := filepath.Join(srcUploads, "social", "instagram")
	ttDir := filepath.Join(srcUploads, "social", "tiktok")
	if err := os.MkdirAll(igDir, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(ttDir, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(igDir, "ig_new_1.jpg"), []byte("new-ig-jpg"), 0644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(ttDir, "tt_new_1.webp"), []byte("new-tt-webp"), 0644); err != nil {
		t.Fatal(err)
	}

	srcStore := newMemoryConfigStore()
	_ = srcStore.WriteJSON(socialSettingsKey, &SocialAdminSettings{
		Instagram: SocialPlatformSettings{
			Username:     "janet_ig",
			ProfileURL:   "https://www.instagram.com/janet_ig/",
			PostLimit:    8,
			AccessToken:  "SECRET_IG_TOKEN",
			ClientSecret: "SECRET_IG_CLIENT",
		},
		TikTok: SocialPlatformSettings{
			Username:   "janet_tt",
			ProfileURL: "https://www.tiktok.com/@janet_tt",
			PostLimit:  10,
		},
	})
	_ = srcStore.WriteJSON(socialFeedKey, &SocialFeedCache{
		Instagram: []SocialFeedItem{
			{
				ID:           "ig1",
				Platform:     "instagram",
				Caption:      "Canton Tower sunset",
				Permalink:    "https://www.instagram.com/p/abc123/",
				MediaType:    "image",
				MediaURL:     "/uploads/social/instagram/ig_new_1.jpg",
				ThumbnailURL: "/uploads/social/instagram/ig_new_1.jpg",
			},
		},
		TikTok: []SocialFeedItem{
			{
				ID:           "tt1",
				Platform:     "tiktok",
				Caption:      "Morning dim sum",
				Permalink:    "https://www.tiktok.com/@janet_tt/video/999",
				MediaType:    "video",
				MediaURL:     "/uploads/social/tiktok/tt_new_1.webp",
				ThumbnailURL: "/uploads/social/tiktok/tt_new_1.webp",
			},
		},
	})

	svc := &SocialService{}
	bundleBytes, filename, err := svc.exportBundleWithStore("all", srcUploads, srcStore)
	if err != nil {
		t.Fatalf("exportBundleWithStore failed: %v", err)
	}
	if !strings.HasPrefix(filename, "tour-janet-social-all-") || !strings.HasSuffix(filename, ".zip") {
		t.Fatalf("unexpected filename: %s", filename)
	}
	if bytes.Contains(bundleBytes, []byte("SECRET_IG_TOKEN")) || bytes.Contains(bundleBytes, []byte("SECRET_IG_CLIENT")) {
		t.Fatal("exported bundle must not contain secrets")
	}

	// 2. Target environment: has obsolete cards, obsolete garbage images, server-side secret, and old Footer links.
	dstUploads := t.TempDir()
	dstIGDir := filepath.Join(dstUploads, "social", "instagram")
	dstTTDir := filepath.Join(dstUploads, "social", "tiktok")
	_ = os.MkdirAll(dstIGDir, 0755)
	_ = os.MkdirAll(dstTTDir, 0755)
	_ = os.WriteFile(filepath.Join(dstIGDir, "stale_ig_1.jpg"), []byte("old-ig-garbage"), 0644)
	_ = os.WriteFile(filepath.Join(dstIGDir, "stale_ig_2.jpg"), []byte("old-ig-garbage-2"), 0644)
	_ = os.WriteFile(filepath.Join(dstTTDir, "stale_tt_1.jpg"), []byte("old-tt-garbage"), 0644)

	dstStore := newMemoryConfigStore()
	_ = dstStore.WriteJSON(socialSettingsKey, &SocialAdminSettings{
		Instagram: SocialPlatformSettings{
			ProfileURL:  "https://www.instagram.com/old_ig/",
			AccessToken: "KEEP_EXISTING_SERVER_TOKEN",
		},
		TikTok: SocialPlatformSettings{
			ProfileURL: "https://www.tiktok.com/@old_tt",
		},
	})
	_ = dstStore.WriteJSON(socialFeedKey, &SocialFeedCache{
		Instagram: []SocialFeedItem{{ID: "old-ig", Platform: "instagram", MediaURL: "/uploads/social/instagram/stale_ig_1.jpg"}},
		TikTok:    []SocialFeedItem{{ID: "old-tt", Platform: "tiktok", MediaURL: "/uploads/social/tiktok/stale_tt_1.jpg"}},
		LastError: "instagram: network unreachable",
	})
	_ = dstStore.WriteJSON(siteSettingsKey, map[string]interface{}{
		"home_hero_title":  "Keep Me",
		"social_instagram": "https://www.instagram.com/old_ig/",
		"social_tiktok":    "https://www.tiktok.com/@old_tt",
	})

	result, err := svc.importBundleWithStore(bundleBytes, dstUploads, dstStore)
	if err != nil {
		t.Fatalf("importBundleWithStore failed: %v", err)
	}
	if result.Scope != "all" || result.InstagramCount != 1 || result.TikTokCount != 1 || result.AssetsImported != 2 || result.RemovedOldAssets != 3 || !result.FooterLinksSynced {
		t.Fatalf("unexpected import result: %+v", result)
	}

	// Verify old garbage images are completely gone and only new assets exist.
	if _, err := os.Stat(filepath.Join(dstIGDir, "stale_ig_1.jpg")); !os.IsNotExist(err) {
		t.Fatal("stale IG image should have been removed")
	}
	if _, err := os.Stat(filepath.Join(dstTTDir, "stale_tt_1.jpg")); !os.IsNotExist(err) {
		t.Fatal("stale TikTok image should have been removed")
	}
	gotIG, err := os.ReadFile(filepath.Join(dstIGDir, "ig_new_1.jpg"))
	if err != nil || string(gotIG) != "new-ig-jpg" {
		t.Fatalf("expected imported IG image, got err=%v content=%q", err, string(gotIG))
	}
	gotTT, err := os.ReadFile(filepath.Join(dstTTDir, "tt_new_1.webp"))
	if err != nil || string(gotTT) != "new-tt-webp" {
		t.Fatalf("expected imported TikTok image, got err=%v content=%q", err, string(gotTT))
	}

	// Verify DB cache overwritten & error cleared.
	var dstCache SocialFeedCache
	if err := dstStore.ReadJSON(socialFeedKey, &dstCache); err != nil {
		t.Fatal(err)
	}
	if dstCache.LastError != "" || len(dstCache.Instagram) != 1 || dstCache.Instagram[0].ID != "ig1" || len(dstCache.TikTok) != 1 || dstCache.TikTok[0].ID != "tt1" {
		t.Fatalf("unexpected dstCache: %+v", dstCache)
	}

	// Verify social_settings updated while preserving server token.
	var dstSettings SocialAdminSettings
	if err := dstStore.ReadJSON(socialSettingsKey, &dstSettings); err != nil {
		t.Fatal(err)
	}
	if dstSettings.Instagram.ProfileURL != "https://www.instagram.com/janet_ig/" || dstSettings.Instagram.AccessToken != "KEEP_EXISTING_SERVER_TOKEN" {
		t.Fatalf("unexpected dstSettings.Instagram: %+v", dstSettings.Instagram)
	}
	if dstSettings.TikTok.ProfileURL != "https://www.tiktok.com/@janet_tt" || dstSettings.TikTok.PostLimit != 10 {
		t.Fatalf("unexpected dstSettings.TikTok: %+v", dstSettings.TikTok)
	}

	// Verify Footer social links synced without losing other site_settings keys.
	var dstSite map[string]interface{}
	if err := dstStore.ReadJSON(siteSettingsKey, &dstSite); err != nil {
		t.Fatal(err)
	}
	if dstSite["home_hero_title"] != "Keep Me" || dstSite["social_instagram"] != "https://www.instagram.com/janet_ig/" || dstSite["social_tiktok"] != "https://www.tiktok.com/@janet_tt" {
		t.Fatalf("unexpected dstSite: %+v", dstSite)
	}
}

func TestSocialBundleSinglePlatformScopePreservesOtherPlatform(t *testing.T) {
	srcUploads := t.TempDir()
	ttDir := filepath.Join(srcUploads, "social", "tiktok")
	_ = os.MkdirAll(ttDir, 0755)
	_ = os.WriteFile(filepath.Join(ttDir, "tt_only.jpg"), []byte("tt-only"), 0644)

	srcStore := newMemoryConfigStore()
	_ = srcStore.WriteJSON(socialSettingsKey, &SocialAdminSettings{
		TikTok: SocialPlatformSettings{ProfileURL: "https://www.tiktok.com/@fresh_tt", PostLimit: 6},
	})
	_ = srcStore.WriteJSON(socialFeedKey, &SocialFeedCache{
		TikTok: []SocialFeedItem{{
			ID:           "tt-only-1",
			Platform:     "tiktok",
			Permalink:    "https://www.tiktok.com/@fresh_tt/video/1",
			MediaURL:     "/uploads/social/tiktok/tt_only.jpg",
			ThumbnailURL: "/uploads/social/tiktok/tt_only.jpg",
		}},
	})

	svc := &SocialService{}
	bundleBytes, _, err := svc.exportBundleWithStore("tiktok", srcUploads, srcStore)
	if err != nil {
		t.Fatalf("export failed: %v", err)
	}

	dstUploads := t.TempDir()
	dstIGDir := filepath.Join(dstUploads, "social", "instagram")
	dstTTDir := filepath.Join(dstUploads, "social", "tiktok")
	_ = os.MkdirAll(dstIGDir, 0755)
	_ = os.MkdirAll(dstTTDir, 0755)
	_ = os.WriteFile(filepath.Join(dstIGDir, "keep_ig.jpg"), []byte("keep-ig"), 0644)
	_ = os.WriteFile(filepath.Join(dstTTDir, "old_tt.jpg"), []byte("old-tt"), 0644)

	dstStore := newMemoryConfigStore()
	_ = dstStore.WriteJSON(socialFeedKey, &SocialFeedCache{
		Instagram: []SocialFeedItem{{ID: "ig-keep", Platform: "instagram", MediaURL: "/uploads/social/instagram/keep_ig.jpg"}},
		TikTok:    []SocialFeedItem{{ID: "tt-old", Platform: "tiktok", MediaURL: "/uploads/social/tiktok/old_tt.jpg"}},
	})

	if _, err := svc.importBundleWithStore(bundleBytes, dstUploads, dstStore); err != nil {
		t.Fatalf("import failed: %v", err)
	}

	if _, err := os.Stat(filepath.Join(dstIGDir, "keep_ig.jpg")); err != nil {
		t.Fatalf("instagram asset must remain untouched: %v", err)
	}
	if _, err := os.Stat(filepath.Join(dstTTDir, "old_tt.jpg")); !os.IsNotExist(err) {
		t.Fatal("old tiktok asset should be removed")
	}

	var dstCache SocialFeedCache
	_ = dstStore.ReadJSON(socialFeedKey, &dstCache)
	if len(dstCache.Instagram) != 1 || dstCache.Instagram[0].ID != "ig-keep" {
		t.Fatalf("instagram cache should be preserved: %+v", dstCache.Instagram)
	}
	if len(dstCache.TikTok) != 1 || dstCache.TikTok[0].ID != "tt-only-1" {
		t.Fatalf("tiktok cache should be replaced: %+v", dstCache.TikTok)
	}
}

func TestSocialBundleImportRejectsInvalidBundlesWithoutTouchingDisk(t *testing.T) {
	dstUploads := t.TempDir()
	dstIGDir := filepath.Join(dstUploads, "social", "instagram")
	_ = os.MkdirAll(dstIGDir, 0755)
	_ = os.WriteFile(filepath.Join(dstIGDir, "existing.jpg"), []byte("must-survive"), 0644)

	dstStore := newMemoryConfigStore()
	svc := &SocialService{}

	// Case 1: invalid zip bytes
	if _, err := svc.importBundleWithStore([]byte("not a zip"), dstUploads, dstStore); err == nil {
		t.Fatal("expected error for non-zip payload")
	}

	// Case 2: manifest references missing asset
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	mw, _ := zw.Create(socialBundleManifestFilename)
	_, _ = mw.Write([]byte(`{"version":1,"scope":"instagram","feed":{"instagram":[{"id":"1","platform":"instagram","media_url":"assets/instagram/missing.jpg"}]}}`))
	_ = zw.Close()
	if _, err := svc.importBundleWithStore(buf.Bytes(), dstUploads, dstStore); err == nil {
		t.Fatal("expected error for missing referenced asset")
	}

	// Case 3: path traversal entry
	buf.Reset()
	zw = zip.NewWriter(&buf)
	ew, _ := zw.Create("../evil.jpg")
	_, _ = ew.Write([]byte("evil"))
	_ = zw.Close()
	if _, err := svc.importBundleWithStore(buf.Bytes(), dstUploads, dstStore); err == nil {
		t.Fatal("expected error for path traversal entry")
	}

	// Existing disk file must still be intact.
	if data, err := os.ReadFile(filepath.Join(dstIGDir, "existing.jpg")); err != nil || string(data) != "must-survive" {
		t.Fatalf("existing file was damaged after rejected imports: err=%v data=%q", err, string(data))
	}
}

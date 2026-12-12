package main

import (
	"flag"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strings"
	"time"
	"tour-guide-blog-backend/internal/dao"
	"tour-guide-blog-backend/internal/service"

	"github.com/spf13/viper"
)

func main() {
	var (
		fromDB       = flag.Bool("from-db", false, "export already-synced social data from local database instead of fetching live")
		configPath   = flag.String("config", "configs/config.yaml", "path to config.yaml (used with --from-db)")
		scope        = flag.String("scope", "", "export scope: all, instagram, or tiktok (auto-inferred in live mode if omitted)")
		instagramURL = flag.String("instagram", "", "Instagram profile URL or username for live fetch")
		tiktokURL    = flag.String("tiktok", "", "TikTok profile URL or username for live fetch")
		limit        = flag.Int("limit", 12, "max posts per platform (1-24)")
		ytDLPBin     = flag.String("yt-dlp", "", "optional path to yt-dlp binary")
		outputPath   = flag.String("out", "", "output .zip file path (defaults to ./tour-janet-social-<scope>-<timestamp>.zip)")
	)
	flag.Parse()

	if strings.TrimSpace(*ytDLPBin) != "" {
		viper.Set("social.tiktok.yt_dlp_bin", strings.TrimSpace(*ytDLPBin))
	}

	var (
		bundleBytes []byte
		defaultName string
		summary     string
		err         error
	)

	if *fromDB {
		viper.SetConfigFile(*configPath)
		if err = viper.ReadInConfig(); err != nil {
			log.Fatalf("Failed to read config %s: %v", *configPath, err)
		}
		dsn := viper.GetString("database.dsn")
		dao.InitDB(dsn, false)

		targetScope := strings.TrimSpace(*scope)
		if targetScope == "" {
			targetScope = "all"
		}

		bundleBytes, defaultName, err = service.Social.ExportBundle(targetScope)
		if err != nil {
			log.Fatalf("Failed to export social bundle from DB: %v", err)
		}
		summary = fmt.Sprintf("exported from DB (scope=%s)", targetScope)
	} else {
		ig := strings.TrimSpace(*instagramURL)
		tt := strings.TrimSpace(*tiktokURL)
		if ig == "" && tt == "" {
			log.Fatalf("Provide at least one of --instagram or --tiktok (or use --from-db to export existing local DB data)")
		}

		targetScope := strings.TrimSpace(*scope)
		if targetScope == "" {
			switch {
			case ig != "" && tt != "":
				targetScope = "all"
			case ig != "":
				targetScope = "instagram"
			default:
				targetScope = "tiktok"
			}
		}

		settings := &service.SocialAdminSettings{
			Instagram: buildPlatformSettings("instagram", ig, *limit),
			TikTok:    buildPlatformSettings("tiktok", tt, *limit),
		}

		var manifest *service.SocialBundleManifest
		bundleBytes, manifest, err = service.Social.FetchAndExportBundle(targetScope, settings)
		if err != nil {
			log.Fatalf("Failed to fetch and export social bundle: %v", err)
		}

		defaultName = fmt.Sprintf("tour-janet-social-%s-%s.zip", manifest.Scope, time.Now().UTC().Format("20060102-150405"))
		summary = fmt.Sprintf(
			"fetched live (scope=%s, instagram=%d, tiktok=%d)",
			manifest.Scope,
			len(manifest.Feed.Instagram),
			len(manifest.Feed.TikTok),
		)
	}

	targetOut := strings.TrimSpace(*outputPath)
	if targetOut == "" {
		targetOut = defaultName
	}

	if dir := filepath.Dir(targetOut); dir != "" && dir != "." {
		if err := os.MkdirAll(dir, 0755); err != nil {
			log.Fatalf("Failed to create output directory %s: %v", dir, err)
		}
	}

	if err := os.WriteFile(targetOut, bundleBytes, 0644); err != nil {
		log.Fatalf("Failed to write bundle %s: %v", targetOut, err)
	}

	fmt.Printf("OK: %s -> %s (%d bytes)\n", summary, targetOut, len(bundleBytes))
}

func buildPlatformSettings(platform, rawInput string, limit int) service.SocialPlatformSettings {
	cleaned := strings.TrimSpace(rawInput)
	if cleaned == "" {
		return service.SocialPlatformSettings{}
	}

	profileURL := cleaned
	if !strings.HasPrefix(cleaned, "http://") && !strings.HasPrefix(cleaned, "https://") {
		username := strings.TrimPrefix(cleaned, "@")
		if platform == "instagram" {
			profileURL = fmt.Sprintf("https://www.instagram.com/%s/", username)
		} else {
			profileURL = fmt.Sprintf("https://www.tiktok.com/@%s", username)
		}
	}

	return service.SocialPlatformSettings{
		ProfileURL: profileURL,
		PostLimit:  limit,
	}
}

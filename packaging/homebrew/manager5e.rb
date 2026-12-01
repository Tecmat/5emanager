# Homebrew cask (submit via PR a homebrew/homebrew-cask):
#   brew audit --new packaging/homebrew/manager5e.rb
# Il cask scarica lo zip macOS (5e.Manager-macos-arm64.zip) dalle GitHub releases.
cask "manager5e" do
  version "0.2.11"
  sha256 "DA SostituireConHashDelloZip" #PLACEHOLDER: sha256 di 5e.Manager-macos-arm64.zip
  url "https://github.com/Tecmat/5emanager/releases/download/v#{version}/5e.Manager-macos-arm64.zip"
  name "5e Manager"
  desc "Gestore di schede D&D 5e (desktop, PWA, Android, server multiplayer)"
  homepage "https://github.com/Tecmat/5emanager"
  app "5e Manager.app"
  zap trash: [
    "~/Library/Application Support/5emanager",
    "~/Library/Caches/5emanager",
  ]
end

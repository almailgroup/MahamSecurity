init:
	flutter clean
	flutter pub get
	dart run build_runner build -d

ipa:
	flutter build ipa --export-options-plist=ExportOptions.plist && open build/ios/ipa

# aab:
# 	flutter build appbundle --no-shrink --dart-define="env=production" && open build/app/outputs/bundle/release

# web_site:
# 	peanut --web-renderer canvaskit
# 	git -c credential.helper= -c core.quotepath=false -c log.showSignature=false push --progress --porcelain origin refs/heads/web-build:refs/heads/web-build --set-upstream

build_runner:
	dart run build_runner build

apk:
	flutter clean
	flutter pub get
	flutter build apk --release
	open build/app/outputs/apk

model:
	dart run build_runner build -d

intl:
	flutter pub global activate intl_utils && flutter pub global run intl_utils:generate

run:
	flutter clean
	flutter pub get
	flutter run --release

xcode:
	cd ios && pod update
	open ios/Runner.xcworkspace && cd ..




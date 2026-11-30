// ignore_for_file: experimental_member_use
import 'package:extended_image/extended_image.dart';
import 'package:flutter/material.dart';
import 'package:pretty_qr_code/pretty_qr_code.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

// ---------------------------------------------------------------------------
// Sealed union for the two supported logo sources
// ---------------------------------------------------------------------------

sealed class QrEmbeddedImage {
  const QrEmbeddedImage();

  /// A bundled asset PNG, e.g. `QrEmbeddedImage.asset('assets/logo/foo.png')`.
  const factory QrEmbeddedImage.asset(String path) = _QrAssetImage;

  /// A remote URL — loaded with caching via ExtendedImage.
  const factory QrEmbeddedImage.network(String url) = _QrNetworkImage;
}

final class _QrAssetImage extends QrEmbeddedImage {
  const _QrAssetImage(this.path);

  final String path;
}

final class _QrNetworkImage extends QrEmbeddedImage {
  const _QrNetworkImage(this.url);

  final String url;
}

// ---------------------------------------------------------------------------
// Widget
// ---------------------------------------------------------------------------

class QrCodeWidget extends StatelessWidget {
  final String data;
  final QrEmbeddedImage? embeddedImage;
  final double size;
  final Color? color;
  final Color? backgroundColor;

  const QrCodeWidget({
    super.key,
    required this.data,
    this.embeddedImage,
    this.size = 200,
    this.color,
    this.backgroundColor,
  });

  @override
  Widget build(BuildContext context) {
    final effectiveBackgroundColor = backgroundColor ?? const Color(0xFFE6E7EA);
    final effectiveForegroundColor = color ?? Colors.black;
    final logoSize = size * 0.14;

    return ConstrainedBox(
      constraints: BoxConstraints.loose(Size.square(size)),
      child: AspectRatio(
        aspectRatio: 1,
        child: Material(
          color: effectiveBackgroundColor,
          borderRadius: ShapeBorderRadius.medium,
          child: Stack(
            alignment: Alignment.center,
            children: [
              PrettyQrView(
                qrImage: QrImage(
                  QrCode.fromData(data: data, errorCorrectLevel: QrErrorCorrectLevel.H),
                ),
                decoration: PrettyQrDecoration(
                  quietZone: const .modules(2),
                  shape: .custom(
                    PrettyQrDotsSymbol(
                      color: effectiveForegroundColor,
                      unifiedFinderPattern: true,
                      unifiedAlignmentPatterns: false,
                      density: 1,
                    ),
                    finderPattern: PrettyQrSquaresSymbol(
                      color: effectiveForegroundColor,
                      unifiedFinderPattern: true,
                      rounding: 0.7,
                      density: 1,
                    ),
                  ),
                ),
              ),
              _QrLogoOverlay(
                image: embeddedImage ?? const QrEmbeddedImage.asset(LogoIcons.appLogo),
                logoSize: logoSize,
                bgColor: effectiveBackgroundColor,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Logo overlay — hides itself entirely on load failure
// ---------------------------------------------------------------------------

class _QrLogoOverlay extends StatefulWidget {
  final QrEmbeddedImage image;
  final double logoSize;
  final Color bgColor;

  const _QrLogoOverlay({
    required this.image,
    required this.logoSize,
    required this.bgColor,
  });

  @override
  State<_QrLogoOverlay> createState() => _QrLogoOverlayState();
}

class _QrLogoOverlayState extends State<_QrLogoOverlay> {
  final _failed = ValueNotifier(false);

  @override
  void dispose() {
    _failed.dispose();
    super.dispose();
  }

  void _onFailed() {
    if (!_failed.value) _failed.value = true;
  }

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder(
      valueListenable: _failed,
      builder: (_, failed, child) => failed ? const SizedBox.shrink() : child!,
      child: Container(
        width: widget.logoSize + 4,
        height: widget.logoSize + 4,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: widget.bgColor,
        ),
        padding: const EdgeInsets.all(2),
        child: ClipOval(child: _buildImage()),
      ),
    );
  }

  Widget _buildImage() =>
      switch (widget.image) {
        _QrAssetImage(:final path) =>
        path.toLowerCase().endsWith('.svg')
            ? SvgImageFromAsset(path, fit: BoxFit.scaleDown,)
            : Image.asset(
          path,
          fit: BoxFit.cover,
          errorBuilder: (_, _, _) {
            _onFailed();
            return const SizedBox.shrink();
          },
        ),
        _QrNetworkImage(:final url) =>
            ExtendedImage.network(
              url,
              fit: BoxFit.cover,
              enableLoadState: true,
              loadStateChanged: (state) =>
              switch (state.extendedImageLoadState) {
                LoadState.loading => const LoadingIndicator(),
                LoadState.failed =>
                    Builder(
                      builder: (_) {
                        _onFailed();
                        return const SizedBox.shrink();
                      },
                    ),
                LoadState.completed => state.completedWidget,
              },
            ),
      };
}

import 'package:extended_image/extended_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:security_saas/src/utils/media_thumbnail.dart';
import 'shimmer.dart';

class ImageFromAsset extends StatelessWidget {
  const ImageFromAsset(
    this.image, {
    this.height,
    this.width,
    this.color,
    this.fit = BoxFit.contain,
    this.matchTextDirection = false,
    this.package,
    super.key,
  });

  const ImageFromAsset.square(
    this.image, {
    double size = 24,
    this.color,
    this.fit = BoxFit.contain,
    this.matchTextDirection = false,
    this.package,
    super.key,
  }) : height = size,
       width = size;
  final String image;
  final double? height;
  final double? width;
  final BoxFit fit;
  final Color? color;
  final bool matchTextDirection;
  final String? package;

  @override
  Widget build(BuildContext context) {
    return Image.asset(
      image,
      fit: fit,
      color: color,
      width: width,
      height: height,
      matchTextDirection: matchTextDirection,
      package: package,
    );
  }
}

class SvgImageFromAsset extends StatelessWidget {
  const SvgImageFromAsset(
    this.image, {
    this.height,
    this.width,
    this.color,
    this.fit = BoxFit.contain,
    this.package,
    this.matchTextDirection = false,
    this.alignment,
    super.key,
  });

  const SvgImageFromAsset.square(
    this.image, {
    double size = 24,
    this.color,
    this.fit = BoxFit.contain,
    this.matchTextDirection = false,
    this.package,
    this.alignment,
    super.key,
  }) : height = size,
       width = size;

  final String image;
  final double? height;
  final double? width;
  final BoxFit fit;
  final Color? color;
  final bool matchTextDirection;
  final String? package;
  final AlignmentGeometry? alignment;

  @override
  Widget build(BuildContext context) {
    return SvgPicture.asset(
      image,
      fit: fit,
      colorFilter: color == null ? null : ColorFilter.mode(color!, BlendMode.srcIn),
      width: width,
      height: height,
      matchTextDirection: matchTextDirection,
      package: package,
      alignment: alignment ?? Alignment.center,
    );
  }
}

class SvgImageFromNetwork extends StatelessWidget {
  const SvgImageFromNetwork(
    this.image, {
    this.height,
    this.width,
    this.color,
    this.fit = BoxFit.contain,
    this.matchTextDirection = false,
    this.alignment,
    required this.placeholderBuilder,
    super.key,
  });

  const SvgImageFromNetwork.square(
    this.image, {
    double size = 24,
    this.color,
    this.fit = BoxFit.contain,
    this.matchTextDirection = false,
    this.alignment,
    required this.placeholderBuilder,
    super.key,
  }) : height = size,
       width = size;

  final String image;
  final double? height;
  final double? width;
  final BoxFit fit;
  final Color? color;
  final bool matchTextDirection;
  final AlignmentGeometry? alignment;
  final WidgetBuilder placeholderBuilder;

  @override
  Widget build(BuildContext context) {
    return SvgPicture.network(
      image,
      fit: fit,
      colorFilter: color == null ? null : ColorFilter.mode(color!, BlendMode.srcIn),
      width: width,
      height: height,
      matchTextDirection: matchTextDirection,
      alignment: alignment ?? Alignment.center,
      placeholderBuilder: placeholderBuilder,
    );
  }
}

class NetworkImageBuilder extends StatefulWidget {
  const NetworkImageBuilder({
    super.key,
    required this.imageUrl,
    required this.placeholderBuilder,
    this.loadingBuilder,
    this.fit,
    this.elevation,
    this.height,
    this.width,
    this.onPressed,
    this.onLongPressed,
    this.shape,
    this.borderRadius,
    this.preferThumbnail,
  });

  const NetworkImageBuilder.square({
    super.key,
    required this.imageUrl,
    required this.placeholderBuilder,
    this.loadingBuilder,
    this.fit,
    this.elevation,
    this.onPressed,
    this.onLongPressed,
    this.borderRadius,
    this.preferThumbnail,
    double size = 48,
  }) : height = size,
       width = size,
       shape = BoxShape.rectangle;

  const NetworkImageBuilder.circle({
    super.key,
    required this.imageUrl,
    required this.placeholderBuilder,
    this.loadingBuilder,
    this.fit,
    this.elevation,
    this.onPressed,
    this.onLongPressed,
    this.preferThumbnail,
    double size = 48,
  }) : height = size,
       width = size,
       shape = BoxShape.circle,
       borderRadius = null;

  final String? imageUrl;
  final BoxFit? fit;
  final double? elevation;
  final double? height;
  final double? width;
  final WidgetBuilder placeholderBuilder;
  final WidgetBuilder? loadingBuilder;
  final VoidCallback? onPressed;
  final VoidCallback? onLongPressed;
  final BoxShape? shape;
  final BorderRadius? borderRadius;

  /// Small list images use the thumbnail. Full-size views keep the original.
  /// When null, images at most 120px on both sides use the thumbnail.
  final bool? preferThumbnail;

  bool get usesThumbnail {
    if (preferThumbnail != null) return preferThumbnail!;
    final boxHeight = height;
    final boxWidth = width;
    if (boxHeight == null || boxWidth == null) return false;
    return boxHeight <= 120 && boxWidth <= 120;
  }

  @override
  State<NetworkImageBuilder> createState() => _NetworkImageBuilderState();
}

class _NetworkImageBuilderState extends State<NetworkImageBuilder> {
  bool _usingOriginal = false;

  @override
  void didUpdateWidget(NetworkImageBuilder oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.imageUrl != widget.imageUrl || oldWidget.preferThumbnail != widget.preferThumbnail) {
      _usingOriginal = false;
    }
  }

  @override
  Widget build(BuildContext context) {
    final originalUrl = widget.imageUrl ?? '';
    final thumbnailUrl = widget.usesThumbnail ? thumbnailUrlFor(originalUrl) : null;
    final thumbnailReady = thumbnailUrl != null && !missingThumbnailUrls.contains(thumbnailUrl);
    final imageUrl = !_usingOriginal && thumbnailReady ? thumbnailUrl : originalUrl;

    final effectiveShape = widget.shape ?? BoxShape.rectangle;
    final effectiveBorderRadius = effectiveShape == BoxShape.circle ? null : widget.borderRadius;
    final effectiveShapeBorder = switch (effectiveShape) {
      BoxShape.rectangle => RoundedRectangleBorder(borderRadius: effectiveBorderRadius ?? BorderRadius.zero),
      BoxShape.circle => const CircleBorder(),
    };

    Widget child = Visibility(
      visible: imageUrl.isNotEmpty,
      replacement: Container(
        height: widget.height,
        width: widget.width,
        clipBehavior: Clip.antiAliasWithSaveLayer,
        decoration: ShapeDecoration(shape: effectiveShapeBorder),
        child: Builder(builder: widget.placeholderBuilder),
      ),
      child: ExtendedImage.network(
        imageUrl,
        key: ValueKey(imageUrl),
        height: widget.height,
        width: widget.width,
        fit: widget.fit ?? BoxFit.cover,
        shape: effectiveShape,
        borderRadius: effectiveBorderRadius,
        enableLoadState: true,
        clearMemoryCacheWhenDispose: false,
        cacheMaxAge: const Duration(days: 7),
        retries: imageUrl == thumbnailUrl ? 0 : 3,
        printError: false,
        loadStateChanged: (state) {
          switch (state.extendedImageLoadState) {
            case LoadState.loading:
              if (widget.loadingBuilder != null) {
                return Builder(builder: widget.loadingBuilder!);
              }
              return const CommonShimmer(child: Material());
            case LoadState.failed:
              if (!_usingOriginal && thumbnailUrl != null && thumbnailUrl != originalUrl) {
                missingThumbnailUrls.add(thumbnailUrl);
                WidgetsBinding.instance.addPostFrameCallback((_) {
                  if (mounted && !_usingOriginal) setState(() => _usingOriginal = true);
                });
                return const CommonShimmer(child: Material());
              }
              return Builder(builder: widget.placeholderBuilder);
            case LoadState.completed:
              return state.completedWidget;
          }
        },
      ),
    );

    if (widget.onPressed != null || widget.onLongPressed != null) {
      child = GestureDetector(onTap: widget.onPressed, onLongPress: widget.onLongPressed, child: child);
    }

    return Material(
      elevation: widget.elevation ?? 0,
      type: MaterialType.canvas,
      shape: effectiveShapeBorder,
      clipBehavior: Clip.antiAlias,
      child: child,
    );
  }
}

import 'dart:io';

import 'package:carousel_slider/carousel_slider.dart';
import 'package:chewie/chewie.dart';
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:security_saas/src/data/model/device_media_model.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/log.dart' show Log;
import 'package:video_player/video_player.dart';

import 'components.dart';

class ImageVideoCarouselView extends StatefulWidget {
  const ImageVideoCarouselView({
    super.key,
    this.videoUrl,
    this.videoThumbnail,
    this.onRemovePressed,
    this.height,
    this.decoration,
    this.hideCloseView = false,
    this.hideDurationView = false,
    this.initializeOnTap = false,
    this.showController = false,
    this.isVideoWidth = false,
    this.isCarousel = false,
    this.index = 0,
    this.carouselList = const [],
    this.carouselMediaFileList = const [],
    this.isOnlyImages = false,
    this.isMediaFromDevice = false,
    this.title,
    this.showVolumeControl,
    this.videoBaseUrl,
  });

  final String? videoUrl;
  final String? videoThumbnail;
  final void Function()? onRemovePressed;
  final double? height;
  final Decoration? decoration;
  final bool hideCloseView;
  final bool hideDurationView;
  final bool initializeOnTap;
  final bool showController;
  final bool isVideoWidth;
  final bool isCarousel;
  final int index;
  final List<String?> carouselList;
  final List<DeviceMediaData> carouselMediaFileList;
  final bool isOnlyImages;
  final bool isMediaFromDevice;
  final List<String>? title;
  final bool? showVolumeControl;
  final String? videoBaseUrl;

  @override
  ImageVideoCarouselViewState createState() => ImageVideoCarouselViewState();
}

class ImageVideoCarouselViewState extends State<ImageVideoCarouselView> {
  late VideoPlayerController _controller;
  late ValueNotifier<bool> _initializeVideoPlayerFuture;
  late ValueNotifier<bool> _isLoaded;
  ChewieController? _chewieController;
  late ValueNotifier<int> currentIndex;

  void _chewieControllerInit(VideoPlayerController videoPlayerController) {
    try {
      _chewieController = ChewieController(
        fullScreenByDefault: false,
        materialProgressColors: ChewieProgressColors(playedColor: context.colorScheme.primary),
        cupertinoProgressColors: ChewieProgressColors(playedColor: context.colorScheme.primary),
        deviceOrientationsOnEnterFullScreen: DeviceOrientation.values,
        videoPlayerController: videoPlayerController,
        autoPlay: true,
        looping: true,
        showOptions: false,
        allowFullScreen: true,
        showControls: true,
      );
    } catch (e) {
      Log.error('ChewieController :: $e');
    }
  }

  void _disposeCurrentVideo() {
    _controller.dispose();
    _chewieController?.dispose();
    _chewieController = null;
    _initializeVideoPlayerFuture.value = false;
  }

  void _initVideo() {
    String? videoPath;
    bool isNetwork = false;

    if (widget.isMediaFromDevice) {
      final media = widget.carouselMediaFileList[currentIndex.value];
      if (media.isFromNetwork) {
        videoPath = media.path;
        isNetwork = true;
      } else if (media.file != null) {
        videoPath = media.file!.path;
      }
    } else if (widget.carouselList.isNotEmpty) {
      videoPath = widget.carouselList[currentIndex.value];
      isNetwork = true;
    }

    if (videoPath != null && (videoPath.isVideo)) {
      _controller =
          isNetwork
              ? VideoPlayerController.networkUrl(
                Uri.parse('${widget.videoBaseUrl}$videoPath'),
                // Uri.parse(videoPath),
              )
              : VideoPlayerController.file(File(videoPath));

      if (!widget.initializeOnTap || widget.isMediaFromDevice) {
        _controller.initialize().then((_) {
          _initializeVideoPlayerFuture.value = true;
          if (widget.showController) _chewieControllerInit(_controller);
        });
      }
    } else {
      Log.error('No valid video file found or file is not an mp4/mov');
    }
  }

  @override
  void initState() {
    super.initState();
    currentIndex = ValueNotifier(widget.index);
    _isLoaded = ValueNotifier(true);
    _initializeVideoPlayerFuture = ValueNotifier(false);
    _initVideo();
    currentIndex.addListener(_initVideo);
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      bottom: true,
      top: false,
      child: Scaffold(
        appBar: CustomAppBar(
          titleWidget: ValueListenableBuilder<int>(
            valueListenable: currentIndex,
            builder: (context, index, child) {
              return Text(widget.title?[index] ?? 'Media Preview');
            },
          ),
        ),
        body: CarouselSlider.builder(
          itemCount: widget.isMediaFromDevice ? widget.carouselMediaFileList.length : widget.carouselList.length,
          carouselController: CarouselSliderController(),
          itemBuilder: (context, index, realIndex) {
            final media = widget.isMediaFromDevice ? widget.carouselMediaFileList[index] : null;
            final mediaPath =
                ((media?.isFromNetwork ?? false) ? media?.path : media?.file?.path) ?? widget.carouselList[index];
            final isVideo = mediaPath?.isVideo ?? false;
            final isImage = mediaPath?.isImage ?? false;

            if (isVideo) {
              return _buildVideoPlayer();
            } else if (isImage) {
              return _buildImage(
                widget.isMediaFromDevice ? mediaPath : widget.carouselList[index],
                isNetwork: media?.isFromNetwork ?? true,
              );
            } else {
              Log.error('invalid type ::: $mediaPath');
              return const SizedBox.shrink();
            }
          },
          options: CarouselOptions(
            initialPage: widget.index,
            viewportFraction: 1,
            height: context.height,
            padEnds: false,
            enableInfiniteScroll: false,
            onPageChanged: (index, _) {
              if (_initializeVideoPlayerFuture.value) {
                Log.debug('Controller disposer');
                _disposeCurrentVideo();
              }
              currentIndex.value = index;
            },
          ),
        ),
      ),
    );
  }

  Widget _buildImage(String? path, {bool isNetwork = false}) {
    return Padding(
      padding: const EdgeInsetsDirectional.symmetric(horizontal: Spacing.small),
      child:
          !isNetwork
              ? ClipRRect(
                borderRadius: ShapeBorderRadius.small,
                child: InteractiveViewer(
                  child: Image.file(
                    errorBuilder:
                        (context, error, stackTrace) => ClipRRect(
                          borderRadius: ShapeBorderRadius.small,
                          child: ImageFromAsset(
                            AppImages.placeholder,
                            fit: BoxFit.contain,
                            width: context.width,
                            height: context.height,
                          ),
                        ),
                    File(path ?? ''),
                    fit: BoxFit.contain,
                    width: context.width,
                    height: context.height,
                  ),
                ),
              )
              : ClipRRect(
                borderRadius: ShapeBorderRadius.small,
                child: InteractiveViewer(
                  child: NetworkImageBuilder(
                    imageUrl: path ?? '',
                    fit: BoxFit.contain,
                    width: context.width,
                    height: context.height,
                    placeholderBuilder:
                        (context) => ClipRRect(
                          borderRadius: ShapeBorderRadius.small,
                          child: ImageFromAsset(
                            AppImages.placeholder,
                            fit: BoxFit.contain,
                            width: context.width,
                            height: context.height,
                          ),
                        ),
                  ),
                ),
              ),
    );
  }

  Widget _buildVideoPlayer() {
    return Container(
      width: context.width,
      height: widget.height ?? context.height * 0.2,
      decoration: widget.decoration ?? const BoxDecoration(borderRadius: ShapeBorderRadius.normal),
      child: ValueListenableBuilder<bool>(
        valueListenable: _initializeVideoPlayerFuture,
        builder: (_, isInitialized, __) {
          if (isInitialized) {
            return Chewie(
              controller:
                  _chewieController ??
                  ChewieController(
                    videoPlayerController: _controller,
                    showOptions: true,
                    showControls: true,
                    allowMuting: widget.showVolumeControl ?? true,
                  ),
            );
          } else {
            return Stack(
              alignment: Alignment.center,
              children: [
                (!widget.initializeOnTap)
                    ? const CircularProgressIndicator()
                    : CircleAvatar(
                      radius: widget.showController ? 25 : 20,
                      backgroundColor: Colors.black45,
                      child: IconButton(
                        onPressed: () {
                          _isLoaded.value = false;
                          _controller.initialize().then((_) {
                            _isLoaded.value = true;
                            _initializeVideoPlayerFuture.value = true;
                            _controller.play();
                            if (widget.showController) _chewieControllerInit(_controller);
                          });
                        },
                        icon: ValueListenableBuilder<bool>(
                          valueListenable: _isLoaded,
                          builder:
                              (_, isLoaded, __) =>
                                  isLoaded
                                      ? Icon(
                                        _controller.value.isPlaying ? Icons.pause : Icons.play_arrow,
                                        color: Colors.white,
                                      )
                                      : const CircularProgressIndicator(),
                        ),
                      ),
                    ),
              ],
            );
          }
        },
      ),
    );
  }

  @override
  void dispose() {
    if (_initializeVideoPlayerFuture.value) {
      _controller.dispose();
    }
    _chewieController?.dispose();
    _isLoaded.dispose();
    _initializeVideoPlayerFuture.dispose();
    super.dispose();
  }
}

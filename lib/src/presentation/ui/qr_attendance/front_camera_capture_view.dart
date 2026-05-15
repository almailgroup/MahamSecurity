import 'package:camera/camera.dart';
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

/// Full-screen front camera preview and capture. Pops with [XFile] or `null` if closed.
class FrontCameraCaptureView extends StatefulWidget {
  const FrontCameraCaptureView({super.key});

  @override
  State<FrontCameraCaptureView> createState() => _FrontCameraCaptureViewState();
}

class _FrontCameraCaptureViewState extends State<FrontCameraCaptureView> {
  CameraController? _controller;
  bool _initializing = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _initCamera();
  }

  Future<void> _initCamera() async {
    try {
      final cameras = await availableCameras();
      CameraDescription? front;
      for (final c in cameras) {
        if (c.lensDirection == CameraLensDirection.front) {
          front = c;
          break;
        }
      }
      front ??= cameras.isNotEmpty ? cameras.first : null;
      if (front == null) {
        setState(() {
          _initializing = false;
          _error = 'No camera available';
        });
        return;
      }
      final controller = CameraController(
        front,
        ResolutionPreset.high,
        enableAudio: false,
        imageFormatGroup: ImageFormatGroup.jpeg,
      );
      await controller.initialize();
      if (!mounted) {
        await controller.dispose();
        return;
      }
      setState(() {
        _controller = controller;
        _initializing = false;
      });
    } catch (e) {
      if (mounted) {
        setState(() {
          _initializing = false;
          _error = e.toString();
        });
      }
    }
  }

  Future<void> _onCapture() async {
    final controller = _controller;
    if (controller == null || !controller.value.isInitialized) return;
    try {
      final file = await controller.takePicture();
      if (mounted) Navigator.of(context).pop(file);
    } catch (_) {
      if (mounted) Navigator.of(context).pop();
    }
  }

  @override
  void dispose() {
    _controller?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    return Scaffold(
      appBar: CustomAppBar(title: context.localizations.captureSelfie),
      body: SafeArea(
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (_initializing)
              const Center(child: CircularProgressIndicator())
            else if (_error != null)
              Center(
                child: Padding(
                  padding: PaddingValue.medium,
                  child: Text(
                    _error!,
                    style: TextStyle(color: colorScheme.onPrimary),
                    textAlign: TextAlign.center,
                  ),
                ),
              )
            else if (_controller != null && _controller!.value.isInitialized)
              ClipRect(child: CameraPreview(_controller!))
            else
              const SizedBox.shrink(),
            if (!_initializing && _error == null && _controller != null && _controller!.value.isInitialized)
              Align(
                alignment: Alignment.bottomCenter,
                child: Padding(
                  padding: const EdgeInsets.only(bottom: 24),
                  child: GestureDetector(
                    onTap: _onCapture,
                    child: Container(
                      width: 72,
                      height: 72,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(color: colorScheme.onPrimary, width: 4),
                        color: colorScheme.surfaceContainerHigh,
                      ),
                      child: Icon(Icons.camera_alt, color: colorScheme.onPrimary, size: 32),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

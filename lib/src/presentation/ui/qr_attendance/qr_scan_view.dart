import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_bloc.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_event.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_state.dart';
import 'package:security_saas/src/presentation/ui/qr_attendance/widgets/qr_scan_overlay.dart';

class QrScanView extends StatefulWidget {
  const QrScanView({super.key});

  @override
  State<QrScanView> createState() => _QrScanViewState();
}

class _QrScanViewState extends State<QrScanView> {
  final MobileScannerController _scannerController = MobileScannerController(
    detectionSpeed: DetectionSpeed.noDuplicates,
    facing: CameraFacing.back,
    torchEnabled: false,
  );

  bool _scanHandled = false;
  bool _torchOn = false;

  @override
  void dispose() {
    _scannerController.dispose();
    super.dispose();
  }

  void _toggleTorch() {
    setState(() => _torchOn = !_torchOn);
    _scannerController.toggleTorch();
  }

  void _onDetect(BarcodeCapture capture) {
    if (_scanHandled) return;

    final raw = capture.barcodes.firstOrNull?.rawValue;
    if (raw.isNullOrEmpty) return;

    bool isCorrect = raw is String;
    if (!isCorrect) {
      showErrorMessage(context: context, content: context.localizations.qrScanError);
      return;
    }

    setState(() => _scanHandled = true);
    _scannerController.pause();
    context.read<HomeBloc>().add(ScanQr(qrKey: raw));
    context.pop();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;

    return Scaffold(
      appBar: CustomAppBar(
        foregroundColor: colorScheme.onPrimary,
        color: colorScheme.onTertiary,
        backIconColor: colorScheme.onPrimary,
        titleWidget: Text(
          l10n.qrScanTitle,
          style: context.theme.textTheme.titleSmall?.copyWith(
            fontWeight: FontWeight.w600,
            color: colorScheme.onPrimary,
          ),
        ),
        action: [
          IconButton(
            onPressed: _toggleTorch,
            icon: Icon(
              _torchOn ? Icons.flashlight_off_rounded : Icons.flashlight_on_rounded,
              color: colorScheme.onPrimary,
            ),
          ),
        ],
      ),
      body: Stack(
        children: [
          // Camera feed
          MobileScanner(
            controller: _scannerController,
            onDetect: _onDetect,
            errorBuilder: (context, error) {
              return Center(
                child: Padding(
                  padding: const EdgeInsets.all(32),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.camera_alt_outlined, color: colorScheme.surfaceContainerHigh, size: 64),
                      const Gap(16),
                      Text(
                        l10n.cameraPermissionRequired,
                        style: TextStyle(color: colorScheme.onPrimary, fontSize: 16),
                        textAlign: TextAlign.center,
                      ),
                    ],
                  ),
                ),
              );
            },
          ),

          // Animated scan overlay
          const QrScanOverlay(),

          // Bottom hint / loading
          Positioned(
            bottom: 56,
            left: 0,
            right: 0,
            child: BlocSelector<HomeBloc, HomeState, bool>(
              selector: (state) => state.status is ProgressStatusProcessing<bool> && _scanHandled,
              builder: (context, isLoading) {
                if (isLoading) {
                  return Column(
                    children: [
                      CircularProgressIndicator(color: colorScheme.onPrimary),
                      const Gap(12),
                      Text(l10n.checkingIn, style: TextStyle(color: colorScheme.surfaceContainerHigh, fontSize: 14)),
                    ],
                  );
                }
                return Text(
                  l10n.qrScanHint,
                  style: TextStyle(color: colorScheme.surfaceContainerHigh, fontSize: 14),
                  textAlign: TextAlign.center,
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

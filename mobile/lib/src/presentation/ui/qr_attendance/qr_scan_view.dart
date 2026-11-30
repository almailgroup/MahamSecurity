import 'dart:convert';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/local_storage_service.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_bloc.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_event.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_state.dart';
import 'package:security_saas/src/presentation/ui/qr_attendance/qr_scan_purpose.dart';
import 'package:security_saas/src/presentation/ui/qr_attendance/widgets/qr_scan_overlay.dart';
import 'package:security_saas/src/presentation/ui/qr_attendance/widgets/visitor_qr_scan_overlay.dart';
import 'package:security_saas/src/utils/enum.dart';

class QrScanView extends StatefulWidget {
  const QrScanView({super.key, this.purpose = QrScanPurpose.attendance});

  final QrScanPurpose purpose;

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
  bool _awaitingSupervisorCheckIn = false;
  bool _resumeAfterError = false;
  bool _torchOn = false;
  HomeBloc? _homeBloc;

  bool get _isSiteSupervisor {
    final userType = DependencyHelper.instance<LocalStorageService>().userData?.userType;
    return userType == UserType.siteSupervisor.value;
  }

  bool get _isVisitorScan => widget.purpose == QrScanPurpose.visitor;

  @override
  void initState() {
    super.initState();
    if (!_isVisitorScan) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        context.read<HomeBloc>().add(const ResetSelfieVerification());
      });
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_isVisitorScan) return;
    _homeBloc = context.read<HomeBloc>();
  }

  @override
  void dispose() {
    if (_isSiteSupervisor) {
      _homeBloc?.add(const ClearAttendanceScanError());
    }
    _scannerController.dispose();
    super.dispose();
  }

  bool _isVisitorCameraActive(MobileScannerState state) {
    return state.isRunning && state.error == null;
  }

  bool _shouldShowPermissionPlaceholder(MobileScannerState state) {
    return state.error?.errorCode == MobileScannerErrorCode.permissionDenied;
  }

  void _onScannerPermissionDenied(MobileScannerException error) {
    if (error.errorCode != MobileScannerErrorCode.permissionDenied || !mounted) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) dismissAlertMessages();
    });
  }

  void _toggleTorch() {
    if (!_scannerController.value.isRunning) return;
    setState(() => _torchOn = !_torchOn);
    _scannerController.toggleTorch();
  }

  static final RegExp _objectIdPattern = RegExp(r'^[a-fA-F0-9]{24}$');
  static final RegExp _visitorPassPattern = RegExp(r'^VS-[a-zA-Z0-9\-]+$', caseSensitive: false);

  bool _isValidVisitorIdentifier(String value) {
    final trimmed = value.trim();
    return _objectIdPattern.hasMatch(trimmed) || _visitorPassPattern.hasMatch(trimmed);
  }

  String? _extractVisitorIdFromUri(Uri uri) {
    for (final key in ['visitorId', 'visitorPass', 'passCode']) {
      final queryValue = uri.queryParameters[key];
      if (queryValue != null && _isValidVisitorIdentifier(queryValue)) {
        return queryValue.trim();
      }
    }

    final segments = uri.pathSegments.where((segment) => segment.isNotEmpty).toList();
    final passIndex = segments.indexWhere((segment) => segment.toLowerCase() == 'visitor-pass');
    if (passIndex != -1 && passIndex + 1 < segments.length) {
      final passCode = Uri.decodeComponent(segments[passIndex + 1]);
      if (_isValidVisitorIdentifier(passCode)) {
        return passCode.trim();
      }
    }

    if (segments.isNotEmpty) {
      final lastSegment = Uri.decodeComponent(segments.last);
      if (_isValidVisitorIdentifier(lastSegment)) {
        return lastSegment.trim();
      }
    }

    return null;
  }

  String? _extractVisitorId(String raw) {
    final trimmed = raw.trim();
    if (_isValidVisitorIdentifier(trimmed)) {
      return trimmed;
    }

    final uri = Uri.tryParse(trimmed);
    if (uri != null) {
      final fromUri = _extractVisitorIdFromUri(uri);
      if (fromUri != null) {
        return fromUri;
      }
    }

    try {
      final decoded = jsonDecode(trimmed);
      if (decoded is Map<String, dynamic>) {
        final visitorId = decoded['visitorId'] ?? decoded['visitorPass'] ?? decoded['passCode'];
        if (visitorId is String && _isValidVisitorIdentifier(visitorId)) {
          return visitorId.trim();
        }
      }
    } catch (_) {}

    return null;
  }

  void _onDetect(BarcodeCapture capture) {
    if (_scanHandled) return;

    final scannerState = _scannerController.value;
    if (_isVisitorScan && !_isVisitorCameraActive(scannerState)) return;

    final raw = capture.barcodes.firstOrNull?.rawValue?.trim();
    if (raw == null || raw.isEmpty) return;

    if (_isVisitorScan) {
      final visitorId = _extractVisitorId(raw);
      if (visitorId == null) {
        showErrorMessage(context: context, content: context.localizations.qrScanError);
        return;
      }
      setState(() => _scanHandled = true);
      _scannerController.pause();
      context.pop(visitorId);
      return;
    }

    setState(() => _scanHandled = true);
    _scannerController.pause();
    context.read<HomeBloc>().add(ScanQr(qrKey: raw));

    if (_isSiteSupervisor) {
      _awaitingSupervisorCheckIn = true;
      return;
    }
    context.pop();
  }

  void _retrySupervisorScan() {
    _resumeAfterError = true;
    context.read<HomeBloc>().add(const ClearAttendanceScanError());
  }

  void _onSupervisorAttendanceStatus(BuildContext context, HomeState state) {
    if (!mounted || !_isSiteSupervisor) return;

    if (state.attendanceScanError.isNotEmpty) {
      if (!_awaitingSupervisorCheckIn) return;
      _awaitingSupervisorCheckIn = false;
      dismissAlertMessages();
      _scannerController.stop();
      setState(() => _scanHandled = false);
      return;
    }

    if (_resumeAfterError) {
      _resumeAfterError = false;
      setState(() => _scanHandled = false);
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        if (!_scannerController.value.isRunning) {
          _scannerController.start();
        }
      });
      return;
    }

    if (!_awaitingSupervisorCheckIn) return;

    final status = state.status;
    if (status is ProgressStatusProcessing<bool>) return;

    _awaitingSupervisorCheckIn = false;
    if (status is ProgressStatusSuccess<bool>) {
      showSuccessMessage(
        context: context,
        content: state.isCheckIn ? context.localizations.attendanceRecorded : context.localizations.qrScanSuccess,
      );
      context.pop();
      return;
    }

    setState(() => _scanHandled = false);
    if (!_scannerController.value.isRunning) {
      _scannerController.start();
    }
  }

  Widget _buildSupervisorCheckInError(AppLocalizations l10n, ColorScheme colorScheme, String message) {
    return ColoredBox(
      color: colorScheme.onTertiary,
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(28, 24, 28, 24),
          child: Column(
            children: [
              const Spacer(),
              Container(
                width: 88,
                height: 88,
                decoration: BoxDecoration(color: colorScheme.error.withValues(alpha: 0.14), shape: BoxShape.circle),
                child: Icon(Icons.error_outline_rounded, color: colorScheme.error, size: 44),
              ),
              const Gap(24),
              Text(
                message,
                textAlign: TextAlign.center,
                style: TextStyle(color: colorScheme.onPrimary, fontSize: 16, height: 1.45, fontWeight: FontWeight.w500),
              ),
              const Spacer(),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: _retrySupervisorScan,
                  style: ElevatedButtonPrimaryStyle(context, expanded: false),
                  child: Text(l10n.tryAgainButtonLabel),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildVisitorScanBody(AppLocalizations l10n) {
    final frameSize = MediaQuery.sizeOf(context).width * 0.70;
    final bodyHeight = MediaQuery.sizeOf(context).height;
    final frameCenterY = bodyHeight * 0.42;
    final hintTop = frameCenterY + frameSize / 2 + 24;

    return ValueListenableBuilder<MobileScannerState>(
      valueListenable: _scannerController,
      builder: (context, scannerState, _) {
        final showPermissionDenied = _shouldShowPermissionPlaceholder(scannerState);
        final isCameraActive = _isVisitorCameraActive(scannerState);

        return Stack(
          children: [
            const ColoredBox(color: Colors.black, child: SizedBox.expand()),
            MobileScanner(
              controller: _scannerController,
              onDetect: _onDetect,
              errorBuilder: (context, error) {
                _onScannerPermissionDenied(error);
                return const SizedBox.shrink();
              },
            ),
            VisitorQrScanOverlay(
              frameSize: frameSize,
              showPermissionDenied: showPermissionDenied,
              permissionMessage: l10n.cameraPermissionRequired,
            ),
            Positioned(
              top: hintTop,
              left: 24,
              right: 24,
              child: Text(
                l10n.visitorQrScanHint,
                style: TextStyle(color: Colors.white.withValues(alpha: 0.75), fontSize: 14, height: 1.4),
                textAlign: TextAlign.center,
              ),
            ),
            if (!showPermissionDenied && !isCameraActive) const Center(child: LoadingIndicator(size: 32)),
          ],
        );
      },
    );
  }

  Widget _buildAttendanceScanBody(AppLocalizations l10n, ColorScheme colorScheme, String hint) {
    return Stack(
      children: [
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
        const QrScanOverlay(),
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
                hint,
                style: TextStyle(color: colorScheme.surfaceContainerHigh, fontSize: 14),
                textAlign: TextAlign.center,
              );
            },
          ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final title = _isVisitorScan ? l10n.visitorQrScanTitle : l10n.qrScanTitle;
    final hint = _isVisitorScan ? l10n.visitorQrScanHint : l10n.qrScanHint;

    if (_isVisitorScan) {
      return ValueListenableBuilder<MobileScannerState>(
        valueListenable: _scannerController,
        builder: (context, scannerState, _) {
          return Scaffold(
            backgroundColor: Colors.black,
            appBar: CustomAppBar(
              foregroundColor: Colors.white,
              color: Colors.black,
              backIconColor: Colors.white,
              titleWidget: Text(
                title,
                style: context.theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600, color: Colors.white),
              ),
              action: [
                IconButton(
                  onPressed: scannerState.isRunning ? _toggleTorch : null,
                  icon: Icon(
                    _torchOn ? Icons.flashlight_off_rounded : Icons.flashlight_on_rounded,
                    color: Colors.white,
                  ),
                ),
              ],
            ),
            body: _buildVisitorScanBody(l10n),
          );
        },
      );
    }

    return BlocListener<HomeBloc, HomeState>(
      listenWhen: (previous, current) =>
          previous.status != current.status || previous.attendanceScanError != current.attendanceScanError,
      listener: _onSupervisorAttendanceStatus,
      child: BlocSelector<HomeBloc, HomeState, String>(
        selector: (state) => _isSiteSupervisor ? state.attendanceScanError : '',
        builder: (context, scanError) {
          final showingError = scanError.isNotEmpty;
          return Scaffold(
            appBar: CustomAppBar(
              foregroundColor: colorScheme.onPrimary,
              color: colorScheme.onTertiary,
              backIconColor: colorScheme.onPrimary,
              titleWidget: Text(
                title,
                style: context.theme.textTheme.titleSmall?.copyWith(
                  fontWeight: FontWeight.w600,
                  color: colorScheme.onPrimary,
                ),
              ),
              action: showingError
                  ? const []
                  : [
                      IconButton(
                        onPressed: _toggleTorch,
                        icon: Icon(
                          _torchOn ? Icons.flashlight_off_rounded : Icons.flashlight_on_rounded,
                          color: colorScheme.onPrimary,
                        ),
                      ),
                    ],
            ),
            body: showingError
                ? _buildSupervisorCheckInError(l10n, colorScheme, scanError)
                : _buildAttendanceScanBody(l10n, colorScheme, hint),
          );
        },
      ),
    );
  }
}

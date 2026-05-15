import 'dart:async';
import 'dart:io';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:image_picker/image_picker.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_bloc.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_event.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_state.dart';
import 'package:security_saas/src/presentation/ui/qr_attendance/front_camera_capture_view.dart';
import 'package:security_saas/src/utils/permission_delegate.dart';

class SelfieVerificationView extends StatefulWidget {
  const SelfieVerificationView({super.key});

  @override
  State<SelfieVerificationView> createState() => _SelfieVerificationViewState();
}

class _SelfieVerificationViewState extends State<SelfieVerificationView> {
  final ImagePicker _picker = ImagePicker();
  XFile? _selfie;
  Timer? _countDownTimer;
  Duration _remaining = Duration.zero;

  @override
  void initState() {
    super.initState();
    _startTimer();
  }

  void _startTimer() {
    _countDownTimer?.cancel();
    _updateRemaining();
    _countDownTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      _updateRemaining();
    });
  }

  void _updateRemaining() {
    final deadline = context.read<HomeBloc>().state.selfieVerificationDeadline;
    if (deadline == null) return;
    final diff = deadline.difference(DateTime.now());
    if (diff.isNegative) {
      _countDownTimer?.cancel();
      setState(() => _remaining = Duration.zero);
      return;
    }
    setState(() => _remaining = diff);
  }

  String _formatDuration(Duration duration) {
    final minutes = duration.inMinutes.remainder(60).toString().padLeft(2, '0');
    final seconds = duration.inSeconds.remainder(60).toString().padLeft(2, '0');
    return '$minutes:$seconds';
  }

  Future<void> _captureSelfie() async {
    if (kIsWeb) {
      final image = await _picker.pickImage(
        source: ImageSource.camera,
        preferredCameraDevice: CameraDevice.front,
      );
      if (image != null && mounted) {
        setState(() => _selfie = image);
      }
      return;
    }

    final delegate = CameraPermissionDelegate(context);
    final granted = await delegate.hasPermission;
    if (!granted) {
      delegate.showPermissionDeniedAlert();
      return;
    }
    if (!mounted) return;

    final image = await Navigator.of(context).push<XFile?>(
      MaterialPageRoute(
        fullscreenDialog: true,
        builder: (_) => const FrontCameraCaptureView(),
      ),
    );
    if (image != null && mounted) {
      setState(() => _selfie = image);
    }
  }

  @override
  void dispose() {
    _countDownTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    final l10n = context.localizations;
    return Scaffold(
      appBar: CustomAppBar(title: l10n.selfieVerification),
      body: BlocListener<HomeBloc, HomeState>(
        listenWhen: (previous, current) => previous.status != current.status,
        listener: (context, state) {
          if (state.status case ProgressStatusSuccess<bool>()) {
            showSuccessMessage(context: context, content: l10n.selfieVerificationSubmittedSuccessfully);
            Navigator.of(context).pop();
          } else if (state.status case ProgressStatusFailed<Object>()) {
            showErrorMessage(context: context, content: (state.status as ProgressStatusFailed).error.toString());
          }
        },
        child: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(l10n.selfieDescription, style: textTheme.bodyMedium),
                const Gap(16),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: colorScheme.errorContainer.withValues(alpha: 0.2),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    '${l10n.timeLeft}: ${_formatDuration(_remaining)}',
                    style: textTheme.titleSmall?.copyWith(color: colorScheme.error),
                  ),
                ),
                const Gap(20),
                Expanded(
                  child: GestureDetector(
                    onTap: _captureSelfie,
                    child: Container(
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: colorScheme.outline),
                      ),
                      child: _selfie == null
                          ? Center(
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Icon(Icons.camera_alt_outlined, size: 48),
                                  const Gap(8),
                                  Text(l10n.tapToCaptureSelfie, style: textTheme.bodyMedium),
                                ],
                              ),
                            )
                          : ClipRRect(
                              borderRadius: BorderRadius.circular(12),
                              child: Image.file(File(_selfie!.path), fit: BoxFit.cover),
                            ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
      bottomNavigationBar: BottomButtonView(
        child: ElevatedButton(
          style: ElevatedButtonPrimaryStyle(context),
          onPressed: () {
            if (_selfie == null) {
              showErrorMessage(context: context, content: l10n.pleaseCaptureYourSelfieFirst);
              return;
            }
            context.read<HomeBloc>().add(SubmitSelfieVerification(selfieFile: _selfie!));
          },
          child: Text(l10n.submitVerification, style: TextStyle(color: context.colorScheme.onPrimary)),
        ),
      ),
    );
  }
}

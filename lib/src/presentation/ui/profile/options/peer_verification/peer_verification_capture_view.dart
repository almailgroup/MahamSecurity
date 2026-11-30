import 'dart:io';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/peer_verification_model.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/data/repository/peer_verification_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/logic/peer_verification_capture_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/widgets/peer_verification_helpers.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class PeerVerificationCaptureScreen extends StatelessWidget {
  const PeerVerificationCaptureScreen({super.key, required this.item});

  final PeerVerificationModel item;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => PeerVerificationCaptureCubit(
        repository: RepositoryProvider.of<PeerVerificationRepository>(context),
        amazonRepository: RepositoryProvider.of<AmazonRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
        peerVerificationId: item.id,
      ),
      child: _CaptureView(item: item),
    );
  }
}

class _CaptureView extends StatefulWidget {
  const _CaptureView({required this.item});

  final PeerVerificationModel item;

  @override
  State<_CaptureView> createState() => _CaptureViewState();
}

class _CaptureViewState extends State<_CaptureView> {
  final _noteController = TextEditingController();

  @override
  void dispose() {
    _noteController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l10n = context.localizations;
    final cubit = context.read<PeerVerificationCaptureCubit>();
    final result = await cubit.submit(note: _noteController.text);
    if (!mounted) return;
    switch (result) {
      case PeerCaptureResult.success:
        showSuccessMessage(context: context, content: l10n.peerVerificationVerified);
        Navigator.of(context).pop(true);
      case PeerCaptureResult.missingInput:
        showErrorMessage(context: context, content: l10n.peerVerificationPhotoOrNoteRequired);
      case PeerCaptureResult.locationRequired:
        showErrorMessage(context: context, content: l10n.peerVerificationLocationRequired);
      case PeerCaptureResult.photoFailed:
        showErrorMessage(context: context, content: l10n.peerVerificationCameraRequired);
      case PeerCaptureResult.failed:
        break;
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final item = widget.item;
    return Scaffold(
      appBar: CustomAppBar(title: l10n.peerVerification),
      body: BlocBuilder<PeerVerificationCaptureCubit, PeerVerificationCaptureState>(
        builder: (context, state) {
          final hasPhoto = state.photoPath != null && state.photoPath!.isNotEmpty;
          return Column(
            children: [
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.all(Spacing.large),
                  children: [
                    Text(l10n.peerVerificationCaptureHint, style: context.textTheme.bodyMedium),
                    const Gap(Spacing.large),
                    _Info(label: l10n.employee, value: item.guard?.name),
                    _Info(label: l10n.siteName, value: item.site?.name),
                    _Info(label: l10n.deadline, value: formatPeerDate(item.deadlineAt, timezone)),
                    const Gap(Spacing.medium),
                    if (hasPhoto)
                      ClipRRect(
                        borderRadius: ShapeBorderRadius.medium,
                        child: Image.file(File(state.photoPath!), height: 220, width: double.infinity, fit: BoxFit.cover),
                      )
                    else
                      OutlinedButton.icon(
                        onPressed: () => context.read<PeerVerificationCaptureCubit>().takePhoto(),
                        icon: const Icon(Icons.photo_camera_outlined),
                        label: Text(l10n.peerVerificationTakePhoto),
                      ),
                    if (hasPhoto) ...[
                      const Gap(Spacing.small),
                      Align(
                        alignment: AlignmentDirectional.centerStart,
                        child:                       TextButton(
                        onPressed: () => context.read<PeerVerificationCaptureCubit>().takePhoto(),
                        child: Text(l10n.peerVerificationTakePhoto),
                      ),
                      ),
                    ],
                    const Gap(Spacing.large),
                    InputFieldDecoration(
                      labelText: l10n.note,
                      child: CommonTextField(
                        controller: _noteController,
                        hintText: l10n.peerVerificationSubmitNotePlaceholder,
                        maxLines: 4,
                        maxLength: 500,
                      ),
                    ),
                    const Gap(Spacing.xSmall),
                    Text(
                      l10n.peerVerificationSubmitNoteHint,
                      style: context.textTheme.bodySmall?.copyWith(
                        color: context.colorScheme.onSurface.applyOpacity(0.6),
                      ),
                    ),
                  ],
                ),
              ),
              BottomButtonView(
                child: ElevatedButton(
                  style: ElevatedButtonPrimaryStyle(context),
                  onPressed: _submit,
                  child: Text(hasPhoto ? l10n.peerVerificationSubmitPhoto : l10n.peerVerificationSubmitNote),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class _Info extends StatelessWidget {
  const _Info({required this.label, required this.value});

  final String label;
  final String? value;

  @override
  Widget build(BuildContext context) {
    final text = value?.trim();
    return Padding(
      padding: const EdgeInsets.only(bottom: Spacing.small),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: context.textTheme.labelSmall?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.55))),
          const Gap(Spacing.xSmall),
          Text(text == null || text.isEmpty ? '—' : text, style: context.textTheme.bodyLarge),
        ],
      ),
    );
  }
}

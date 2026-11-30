import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/missed_selfie_action_model.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/missed_selfie_actions/selfie_reminder_flow.dart';
import 'package:security_saas/src/presentation/ui/profile/options/missed_selfie_actions/widgets/submitted_reason_block.dart';

Future<bool?> showAcceptSelfieReminderDialog(BuildContext context, MissedSelfieActionModel item) {
  return showDialog<bool>(
    context: context,
    builder: (dialogContext) => _AcceptSelfieReminderDialog(item: item),
  );
}

class _AcceptSelfieReminderDialog extends StatefulWidget {
  const _AcceptSelfieReminderDialog({required this.item});

  final MissedSelfieActionModel item;

  @override
  State<_AcceptSelfieReminderDialog> createState() => _AcceptSelfieReminderDialogState();
}

class _AcceptSelfieReminderDialogState extends State<_AcceptSelfieReminderDialog> {
  final _notesFormKey = GlobalKey<FormState>();
  final TextEditingController _notesController = TextEditingController();
  bool _submitting = false;

  @override
  void dispose() {
    _notesController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l10n = context.localizations;
    if (!(_notesFormKey.currentState?.validate() ?? false)) return;
    final notes = _notesController.text.trim();

    setState(() => _submitting = true);
    try {
      await context.read<GuardRepository>().reviewSelfieReminder(
        id: widget.item.id ?? '',
        decision: SelfieReminderReviewDecision.accepted,
        reviewNotes: notes,
      );
      if (!mounted) return;
      showSuccessMessage(context: context, content: l10n.selfieReminderReviewedSuccessfully);
      Navigator.of(context).pop(true);
    } catch (error) {
      if (mounted) showErrorMessage(context: context, content: selfieReminderErrorMessage(error));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final imageUrl = _selfieImageUrl(widget.item.selfieImageUrl);

    return Dialog(
      insetPadding: const EdgeInsets.all(Spacing.normal),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: 560, maxHeight: MediaQuery.sizeOf(context).height * 0.9),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.normal, Spacing.small, Spacing.small),
              child: Row(
                children: [
                  Expanded(child: Text(l10n.approve, style: context.textTheme.titleMedium)),
                  IconButton(
                    tooltip: l10n.close,
                    onPressed: _submitting ? null : () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
            ),
            Divider(height: 1, thickness: 1, color: context.colorScheme.onPrimaryContainer.applyOpacity(0.3)),
            Flexible(
              fit: FlexFit.loose,
              child: Form(
                key: _notesFormKey,
                child: ListView(
                  shrinkWrap: true,
                  primary: false,
                  padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.normal, Spacing.large, Spacing.normal),
                  children: [
                    SelfieReminderSubmittedReasons(
                      guardReason: widget.item.guardReason,
                      siteReviewNotes: widget.item.siteReviewNotes,
                    ),
                    if (imageUrl.isNotEmpty) ...[
                      Text(l10n.selfieReminderUploadedSelfie, style: context.textTheme.bodySmall),
                      const Gap(Spacing.xSmall),
                      Align(
                        alignment: AlignmentDirectional.centerStart,
                        child: InkWell(
                          onTap: () => _showSelfiePreview(context, imageUrl),
                          borderRadius: BorderRadius.circular(8),
                          child: ClipRRect(
                            borderRadius: BorderRadius.circular(8),
                            child: NetworkImageBuilder(
                              imageUrl: imageUrl,
                              width: 56,
                              height: 56,
                              fit: BoxFit.cover,
                              placeholderBuilder: (context) =>
                                  const SizedBox(width: 56, height: 56, child: Icon(Icons.broken_image_outlined)),
                            ),
                          ),
                        ),
                      ),
                      const Gap(Spacing.medium),
                    ],
                    InputFieldDecoration(
                      labelText: l10n.selfieReminderReasonLabel,
                      isRequired: true,
                      child: CommonTextField(
                        controller: _notesController,
                        maxLines: 3,
                        hintText: l10n.selfieReminderApproveReasonPlaceholder,
                        validator: (value) {
                          if ((value ?? '').trim().length < 5) {
                            return l10n.selfieReminderApproveReasonRequired;
                          }
                          return null;
                        },
                      ),
                    ),
                  ],
                ),
              ),
            ),
            Divider(height: 1, thickness: 1, color: context.colorScheme.onPrimaryContainer.applyOpacity(0.3)),
            Padding(
              padding: const EdgeInsets.all(Spacing.normal),
              child: Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      style: _dialogButtonStyle(context, filled: false),
                      onPressed: _submitting ? null : () => Navigator.of(context).pop(),
                      child: Text(l10n.cancel),
                    ),
                  ),
                  const Gap(Spacing.small),
                  Expanded(
                    child: ElevatedButton(
                      style: _dialogButtonStyle(context, filled: true),
                      onPressed: _submitting ? null : _submit,
                      child: Text(l10n.submit),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

ButtonStyle _dialogButtonStyle(BuildContext context, {required bool filled}) {
  const shape = WidgetStatePropertyAll(Shapes.small);
  const padding = WidgetStatePropertyAll(EdgeInsets.symmetric(vertical: Spacing.medium, horizontal: Spacing.normal));
  const minimumSize = WidgetStatePropertyAll(LayoutConstants.minimumButtonSize);
  if (!filled) {
    return OutlinedButton.styleFrom(
      shape: Shapes.small,
      padding: const EdgeInsets.symmetric(vertical: Spacing.medium, horizontal: Spacing.normal),
      minimumSize: LayoutConstants.minimumButtonSize,
      foregroundColor: context.colorScheme.onSurface,
      side: BorderSide(color: context.colorScheme.onSurface.applyOpacity(0.35)),
    ).copyWith(shape: shape, padding: padding, minimumSize: minimumSize);
  }
  return ElevatedButtonPrimaryStyle(
    context,
    expanded: false,
  ).copyWith(shape: shape, padding: padding, minimumSize: minimumSize);
}

String _selfieImageUrl(String? path) {
  final value = path?.trim() ?? '';
  if (value.isEmpty) return '';
  if (value.startsWith('http://') || value.startsWith('https://')) return value;
  final base = AppEnvironment.fromDartEnvironment().imageBaseUrl;
  return '$base${value.startsWith('/') ? value.substring(1) : value}';
}

void _showSelfiePreview(BuildContext context, String imageUrl) {
  showDialog<void>(
    context: context,
    builder: (dialogContext) {
      return Dialog(
        insetPadding: const EdgeInsets.all(Spacing.large),
        backgroundColor: Colors.transparent,
        child: Stack(
          alignment: Alignment.center,
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: Image.network(
                imageUrl,
                fit: BoxFit.contain,
                errorBuilder: (context, error, stackTrace) => const Padding(
                  padding: EdgeInsets.all(Spacing.xLarge),
                  child: Icon(Icons.broken_image_rounded, size: 48, color: Colors.white),
                ),
              ),
            ),
            Positioned(
              top: 8,
              right: 8,
              child: Material(
                color: Colors.black54,
                shape: const CircleBorder(),
                child: IconButton(
                  visualDensity: VisualDensity.compact,
                  tooltip: MaterialLocalizations.of(dialogContext).closeButtonTooltip,
                  icon: const Icon(Icons.close, color: Colors.white, size: 22),
                  onPressed: () => Navigator.of(dialogContext).pop(),
                ),
              ),
            ),
          ],
        ),
      );
    },
  );
}

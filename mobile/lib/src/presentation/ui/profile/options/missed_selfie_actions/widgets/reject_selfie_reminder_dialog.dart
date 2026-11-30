import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/missed_selfie_action_model.dart';
import 'package:security_saas/src/data/model/penalty_option_model.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/penalty_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/cascade_action_note.dart';
import 'package:security_saas/src/presentation/ui/profile/options/missed_selfie_actions/selfie_reminder_flow.dart';
import 'package:security_saas/src/presentation/ui/profile/options/missed_selfie_actions/widgets/submitted_reason_block.dart';

Future<bool?> showRejectSelfieReminderDialog(BuildContext context, MissedSelfieActionModel item) {
  return showDialog<bool>(
    context: context,
    builder: (dialogContext) => _RejectSelfieReminderDialog(item: item),
  );
}

class _RejectSelfieReminderDialog extends StatefulWidget {
  const _RejectSelfieReminderDialog({required this.item});

  final MissedSelfieActionModel item;

  @override
  State<_RejectSelfieReminderDialog> createState() => _RejectSelfieReminderDialogState();
}

class _RejectSelfieReminderDialogState extends State<_RejectSelfieReminderDialog> {
  int _reviewAction = SelfieReminderReviewAction.absent;
  final _notesFormKey = GlobalKey<FormState>();
  final TextEditingController _notesController = TextEditingController();
  final TextEditingController _amountController = TextEditingController();
  List<PenaltyOptionModel> _penaltyOptions = [];
  PenaltyOptionModel? _penaltyOption;
  bool _loadingPenalties = false;
  bool _submitting = false;

  @override
  void dispose() {
    _notesController.dispose();
    _amountController.dispose();
    super.dispose();
  }

  Future<void> _loadPenaltyOptions() async {
    if (_penaltyOptions.isNotEmpty || _loadingPenalties) return;
    setState(() => _loadingPenalties = true);
    try {
      _penaltyOptions = await context.read<PenaltyRepository>().getActivePenaltyOptions();
    } catch (error) {
      if (mounted) showErrorMessage(context: context, content: selfieReminderErrorMessage(error));
    } finally {
      if (mounted) setState(() => _loadingPenalties = false);
    }
  }

  Future<void> _submit() async {
    final l10n = context.localizations;
    if (!(_notesFormKey.currentState?.validate() ?? false)) return;
    final notes = _notesController.text.trim();

    String? penaltyOptionId;
    double? penaltyAmount;
    if (_reviewAction == SelfieReminderReviewAction.penalty) {
      if (_penaltyOption == null) {
        showErrorMessage(context: context, content: l10n.selfieReminderPenaltyOptionRequired);
        return;
      }
      penaltyAmount = double.tryParse(_amountController.text.trim());
      if (penaltyAmount == null || penaltyAmount <= 0) {
        showErrorMessage(context: context, content: l10n.selfieReminderPenaltyAmountRequired);
        return;
      }
      penaltyOptionId = _penaltyOption!.id;
    }

    setState(() => _submitting = true);
    try {
      await context.read<GuardRepository>().reviewSelfieReminder(
        id: widget.item.id ?? '',
        decision: SelfieReminderReviewDecision.rejected,
        reviewAction: _reviewAction,
        reviewNotes: notes,
        penaltyOptionId: penaltyOptionId,
        penaltyAmount: penaltyAmount,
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
    final languageCode = Localizations.localeOf(context).languageCode;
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
                  Expanded(child: Text(l10n.reject, style: context.textTheme.titleMedium)),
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
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.normal, Spacing.large, Spacing.normal),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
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
                    InputFieldLabel(l10n.selfieReminderReviewAction, isRequired: true),
                    const Gap(Spacing.small),
                    LayoutBuilder(
                      builder: (context, constraints) {
                        final sideBySide = constraints.maxWidth >= 520;
                        final cards = [
                          _RejectActionCard(
                            label: l10n.selfieReminderActionAbsent,
                            icon: Icons.person_off_outlined,
                            selected: _reviewAction == SelfieReminderReviewAction.absent,
                            onTap: () => setState(() => _reviewAction = SelfieReminderReviewAction.absent),
                          ),
                          _RejectActionCard(
                            label: l10n.selfieReminderActionHalfDay,
                            icon: Icons.calendar_month_outlined,
                            selected: _reviewAction == SelfieReminderReviewAction.halfDay,
                            onTap: () => setState(() => _reviewAction = SelfieReminderReviewAction.halfDay),
                          ),
                          _RejectActionCard(
                            label: l10n.selfieReminderActionPenalty,
                            icon: Icons.payments_outlined,
                            selected: _reviewAction == SelfieReminderReviewAction.penalty,
                            onTap: () {
                              setState(() => _reviewAction = SelfieReminderReviewAction.penalty);
                              _loadPenaltyOptions();
                            },
                          ),
                        ];
                        if (!sideBySide) {
                          return Column(
                            children: [
                              for (var i = 0; i < cards.length; i++) ...[if (i > 0) const Gap(Spacing.small), cards[i]],
                            ],
                          );
                        }
                        return Row(
                          children: [
                            for (var i = 0; i < cards.length; i++) ...[
                              if (i > 0) const Gap(Spacing.small),
                              Expanded(child: cards[i]),
                            ],
                          ],
                        );
                      },
                    ),
                    const Gap(Spacing.medium),
                    const CascadeActionNote(),
                    if (_reviewAction == SelfieReminderReviewAction.penalty) ...[
                      const Gap(Spacing.medium),
                      if (_loadingPenalties)
                        const LoadingIndicator(size: 24)
                      else
                        InputFieldDecoration(
                          labelText: l10n.penaltyOption,
                          child: CustomDropDown<PenaltyOptionModel>(
                            items: _penaltyOptions,
                            value: _penaltyOption,
                            hintText: l10n.selectPenaltyOption,
                            itemModel: (value) => value?.dropdownLabel(languageCode) ?? '',
                            onChanged: (value) {
                              setState(() {
                                _penaltyOption = value;
                                if (value?.amount != null && value!.amount! > 0) {
                                  _amountController.text = value.amount!.toString();
                                }
                              });
                            },
                          ),
                        ),
                      const Gap(Spacing.small),
                      InputFieldDecoration(
                        labelText: l10n.penaltyOptionAmount,
                        child: CommonTextField(
                          controller: _amountController,
                          keyboardType: const TextInputType.numberWithOptions(decimal: true),
                          inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9.]'))],
                          hintText: l10n.penaltyOptionAmount,
                        ),
                      ),
                    ],
                    const Gap(Spacing.medium),
                    Form(
                      key: _notesFormKey,
                      child: InputFieldDecoration(
                        labelText: l10n.notes,
                        isRequired: true,
                        child: CommonTextField(
                          controller: _notesController,
                          maxLines: 3,
                          hintText: l10n.selfieReminderEnterReason,
                          validator: (value) {
                            if ((value ?? '').trim().length < 5) {
                              return l10n.selfieReminderRejectReasonRequired;
                            }
                            return null;
                          },
                        ),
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

class _RejectActionCard extends StatelessWidget {
  const _RejectActionCard({required this.label, required this.icon, required this.selected, required this.onTap});

  final String label;
  final IconData icon;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final borderColor = selected ? context.colorScheme.primary : context.colorScheme.onSurface.applyOpacity(0.35);
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.medium),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: borderColor, width: selected ? 1.5 : 1),
          color: selected ? context.colorScheme.primary.applyOpacity(0.08) : context.colorScheme.surface,
        ),
        child: Row(
          children: [
            Icon(selected ? Icons.radio_button_checked : Icons.radio_button_off, size: 18, color: borderColor),
            const Gap(Spacing.small),
            CircleAvatar(
              radius: 16,
              backgroundColor: context.colorScheme.surfaceContainerHighest,
              child: Icon(icon, size: 16, color: context.colorScheme.onSurface),
            ),
            const Gap(Spacing.small),
            Expanded(child: Text(label, style: context.textTheme.titleSmall, maxLines: 2)),
          ],
        ),
      ),
    );
  }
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

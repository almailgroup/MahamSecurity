import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/leave_summary/logic/leave_summary_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/leave_summary/logic/leave_summary_event.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

class LeaveSummaryListItem extends StatelessWidget {
  final LeaveResponseData data;
  final bool showDecision;
  final bool isSelected;
  final String? reasonError;
  final ValueChanged<bool>? onSelected;
  final ValueChanged<String>? onReasonChanged;

  const LeaveSummaryListItem({
    super.key,
    required this.data,
    this.showDecision = false,
    this.isSelected = false,
    this.reasonError,
    this.onSelected,
    this.onReasonChanged,
  });

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();

    return CommonCard(
      padding: PaddingValue.normal,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              if (showDecision && data.status == LeaveRequestStatus.pending) ...[
                Checkbox(
                  value: isSelected,
                  onChanged: (value) => onSelected?.call(value ?? false),
                ),
                const Gap(Spacing.xSmall),
              ],
              (data.userId?.profileImage).isNullOrEmpty
                  ? const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnProfile)
                  : Container(
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(color: context.colorScheme.onSecondaryContainer),
                      ),
                      child: ClipOval(
                        child: NetworkImageBuilder(
                          imageUrl:
                              '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${(data.userId?.profileImage)}',
                          fit: BoxFit.cover,
                          height: 48,
                          width: 48,
                          placeholderBuilder: (context) => const UserAvatar(),
                        ),
                      ),
                    ),
              const Gap(Spacing.small),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(data.userId?.name?.capitalize ?? '', style: textTheme.titleMedium),
                    Text(data.userId?.email ?? ''),
                  ],
                ),
              ),
              const Gap(Spacing.small),
              TextButton(
                onPressed: () {},
                style: ButtonStyle(
                  backgroundColor: WidgetStatePropertyAll(data.status?.color),
                  foregroundColor: WidgetStatePropertyAll(colorScheme.onPrimary),
                  visualDensity: VisualDensity.compact,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                ),
                child: Text(
                  data.status?.name ?? '',
                  style: textTheme.bodySmall?.copyWith(color: colorScheme.onPrimary, fontWeight: FontWeight.w600),
                ),
              ),
            ],
          ),
          Divider(color: colorScheme.onSurface.applyOpacity(0.08), height: Spacing.large),

          Row(
            children: [
              Expanded(
                child: _CommonTextWidget(title: '${l10n.leaveType}:', value: data.leaveType?.getLocalizedValue() ?? ''),
              ),
              const Gap(Spacing.small),
              Expanded(
                child: _CommonTextWidget(title: '${l10n.totalDays}:', value: data.totalDays?.toString() ?? ''),
              ),
            ],
          ),
          if (!data.approvedAt.isNullOrEmpty) ...[
            const Gap(Spacing.small),
            _CommonTextWidget(
              title: '${l10n.approvedDate}:',
              value: DateFormat(
                'MMMM dd, yyyy',
                commonRepo.getLanguageCode() ?? 'en',
              ).format(DateTime.parse(data.approvedAt ?? '').toCompanyTimeZone(timezone)),
            ),
          ],
          if (showDecision && data.status == LeaveRequestStatus.pending) ...[
            const Gap(Spacing.small),
            _LeaveDecisionActions(
              leaveId: data.id ?? '',
              isSelected: isSelected,
              reasonError: reasonError,
              onReasonChanged: onReasonChanged,
            ),
          ] else if ((data.companyRejectionReason ?? data.rejectionReason)?.trim().isNotEmpty ?? false) ...[
            const Gap(Spacing.small),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${l10n.rejectionReason}: ', style: textTheme.labelLarge),
                Expanded(child: Text((data.companyRejectionReason ?? data.rejectionReason ?? '').trim())),
              ],
            ),
          ],
          if (!data.leaveDate.isNullOrEmpty) ...[
            const Gap(Spacing.small),
            Text('${l10n.leaveDate}: ', style: textTheme.labelLarge),
            Wrap(
              spacing: Spacing.small,
              children: List.generate(
                data.leaveDate!.length,
                (index) => Chip(
                  labelStyle: textTheme.bodySmall,
                  labelPadding: const EdgeInsets.symmetric(horizontal: Spacing.xSmall),
                  padding: PaddingValue.zero,
                  visualDensity: VisualDensity.compact,
                  label: Text(
                    '${DateFormat('MMMM dd, yyyy', commonRepo.getLanguageCode() ?? 'en').format(DateTime.parse(data.leaveDate![index].date ?? '').toCompanyTimeZone(timezone))} (${LeaveOptions.values.firstWhere((element) => element.value == data.leaveDate![index].durationType).getLocalizedValue()})',
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

bool canDecidePayrollLeave(BuildContext context) {
  final userType = UserType.fromValue(
    context.select<UserProfileBloc, UserData?>((value) => value.state.data)?.userType,
  );
  return userType == UserType.company || userType == UserType.companyRole;
}

class _LeaveDecisionActions extends StatefulWidget {
  const _LeaveDecisionActions({
    required this.leaveId,
    required this.isSelected,
    this.reasonError,
    this.onReasonChanged,
  });

  final String leaveId;
  final bool isSelected;
  final String? reasonError;
  final ValueChanged<String>? onReasonChanged;

  @override
  State<_LeaveDecisionActions> createState() => _LeaveDecisionActionsState();
}

class _LeaveDecisionActionsState extends State<_LeaveDecisionActions> {
  late final TextEditingController _reasonController;
  String? _reasonError;

  @override
  void initState() {
    super.initState();
    _reasonController = TextEditingController();
  }

  @override
  void dispose() {
    _reasonController.dispose();
    super.dispose();
  }

  Future<void> _approve() async {
    final localizations = context.localizations;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) {
        return CustomAlertDialog(
          title: localizations.approve,
          description: localizations.approveDesc,
          action: Row(
            spacing: Spacing.small,
            children: [
              Flexible(
                child: ElevatedButton(
                  onPressed: () => dialogContext.pop(false),
                  style: ElevatedButtonSecondaryStyle(dialogContext),
                  child: Text(localizations.cancel),
                ),
              ),
              Flexible(
                child: ElevatedButton(
                  onPressed: () => dialogContext.pop(true),
                  style: ElevatedButtonPrimaryStyle(dialogContext, buttonColor: AppColors.greenColor),
                  child: Text(localizations.approve),
                ),
              ),
            ],
          ),
        );
      },
    );
    if (confirmed != true || !mounted || widget.leaveId.isEmpty) return;
    context.read<LeaveSummaryBloc>().add(ApprovePayrollLeave(widget.leaveId));
  }

  Future<void> _reject() async {
    final reason = _reasonController.text.trim();
    if (reason.isEmpty) {
      setState(() => _reasonError = context.localizations.rejectionReasonEmptyError);
      return;
    }
    final localizations = context.localizations;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) {
        return CustomAlertDialog(
          title: localizations.reject,
          description: localizations.areYouSureYouWantToRejectTheLeaveIf,
          action: Row(
            spacing: Spacing.small,
            children: [
              Flexible(
                child: ElevatedButton(
                  onPressed: () => dialogContext.pop(false),
                  style: ElevatedButtonSecondaryStyle(dialogContext),
                  child: Text(localizations.cancel),
                ),
              ),
              Flexible(
                child: ElevatedButton(
                  onPressed: () => dialogContext.pop(true),
                  style: ElevatedButtonPrimaryStyle(dialogContext, buttonColor: dialogContext.colorScheme.error),
                  child: Text(localizations.reject),
                ),
              ),
            ],
          ),
        );
      },
    );
    if (confirmed != true || !mounted || widget.leaveId.isEmpty) return;
    context.read<LeaveSummaryBloc>().add(RejectPayrollLeave(widget.leaveId, reason));
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final colorScheme = context.colorScheme;
    final shownError = _reasonError ?? widget.reasonError;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        InputFieldDecoration(
          labelText: localizations.rejectionReason,
          child: CommonTextField(
            controller: _reasonController,
            hintText: localizations.rejectionReasonHint,
            textInputAction: TextInputAction.done,
            onChanged: (value) {
              if (_reasonError != null) setState(() => _reasonError = null);
              widget.onReasonChanged?.call(value);
            },
          ),
        ),
        if (shownError != null) ...[
          const Gap(Spacing.xSmall),
          Text(shownError, style: context.textTheme.bodySmall?.copyWith(color: colorScheme.error)),
        ],
        const Gap(Spacing.small),
        Row(
          children: [
            _DecisionIconButton(
              tooltip: localizations.approve,
              background: AppColors.greenColor,
              icon: Icons.check,
              onPressed: widget.isSelected ? null : _approve,
            ),
            const Gap(Spacing.small),
            _DecisionIconButton(
              tooltip: localizations.reject,
              background: colorScheme.error,
              icon: Icons.close,
              onPressed: widget.isSelected ? null : _reject,
            ),
          ],
        ),
      ],
    );
  }
}

class _DecisionIconButton extends StatelessWidget {
  const _DecisionIconButton({
    required this.tooltip,
    required this.background,
    required this.icon,
    required this.onPressed,
  });

  final String tooltip;
  final Color background;
  final IconData icon;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: Material(
        color: onPressed == null ? background.applyOpacity(0.4) : background,
        borderRadius: ShapeBorderRadius.small,
        child: InkWell(
          onTap: onPressed,
          borderRadius: ShapeBorderRadius.small,
          child: SizedBox(
            width: 36,
            height: 36,
            child: Icon(icon, color: context.colorScheme.onPrimary, size: 20),
          ),
        ),
      ),
    );
  }
}

class _CommonTextWidget extends StatelessWidget {
  final String title;
  final String value;

  const _CommonTextWidget({required this.title, required this.value});

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: textTheme.labelLarge),
        Text(value),
      ],
    );
  }
}

class LeaveSummaryListItemShimmer extends StatelessWidget {
  const LeaveSummaryListItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return CommonCard(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.xMedium, vertical: Spacing.normal),

      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              IconShimmer(),
              Gap(Spacing.small),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [TextShimmer(width: 120), TextShimmer(width: 100)],
                ),
              ),
              Gap(Spacing.small),
              BoxShimmer(width: 100, height: 30, radius: 20),
            ],
          ),
          const CommonDivider(paddingSize: Spacing.large),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const TextShimmer(width: 100),
              TextShimmer(width: context.width),
            ],
          ),
          const Gap(Spacing.small),
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const TextShimmer(width: 100),
                    TextShimmer(width: context.width),
                  ],
                ),
              ),
              const Gap(Spacing.small),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const TextShimmer(width: 100),
                    TextShimmer(width: context.width),
                  ],
                ),
              ),
            ],
          ),
          const Gap(Spacing.small),

          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const TextShimmer(width: 100),
              TextShimmer(width: context.width),
            ],
          ),
        ],
      ),
    );
  }
}

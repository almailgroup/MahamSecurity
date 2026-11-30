import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/process_payroll/logic/process_payroll_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/process_payroll/logic/process_payroll_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/process_payroll/logic/process_payroll_state.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

export 'incomplete_task_penalties_modal.dart';
class ProcessPayrollArgs {
  final String? id;
  final int? month;
  final int? year;
  final int? assigneeUserType;

  const ProcessPayrollArgs({this.id, this.month, this.year, this.assigneeUserType});

  Map<String, dynamic> toMap() {
    return {'id': id, 'month': month, 'year': year, 'assigneeUserType': assigneeUserType};
  }

  factory ProcessPayrollArgs.fromMap(Map<String, dynamic> map) {
    return ProcessPayrollArgs(
      id: map['id'] as String?,
      month: map['month'] as int?,
      year: map['year'] as int?,
      assigneeUserType: map['assigneeUserType'] as int?,
    );
  }
}

bool isPayrollRowSelectable(MonthlyPayrollSummaryData data) {
  if (data.payrollSetting == null || data.guard?.id == null) return false;
  final isSalaryGiven = data.isSalaryGiven ?? false;
  final isEmailSent = data.isEmailSent ?? false;
  return !isSalaryGiven || !isEmailSent;
}

class SliverProcessPayroll extends StatelessWidget {
  const SliverProcessPayroll({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

class ProcessPayrollItemView extends StatelessWidget {
  const ProcessPayrollItemView({
    super.key,
    required this.data,
    required this.isSelected,
    required this.onChanged,
  });

  final MonthlyPayrollSummaryData data;
  final bool isSelected;
  final ValueChanged<bool?> onChanged;

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    final hasBankDetails = !(data.payrollSetting?.bankDetails?.id.isNullOrEmpty ?? true);
    final isSalaryGiven = data.isSalaryGiven ?? false;
    final isEmailSent = data.isEmailSent ?? false;
    final canSelect = isPayrollRowSelectable(data);

    return Row(
      children: [
        Expanded(
          child: GestureDetector(
            onTap: () {
              if (canSelect) {
                onChanged(!isSelected);
              }
            },
            child: CommonCard(
              child: Padding(
                padding: const EdgeInsetsDirectional.only(
                  start: Spacing.normal,
                  end: Spacing.normal,
                  top: Spacing.normal,
                  bottom: Spacing.normal,
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.start,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      spacing: Spacing.normal,
                      children: [
                        (data.guard?.profileImage).isNullOrEmpty
                            ? const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnProfile)
                            : Container(
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(color: context.colorScheme.onSecondaryContainer),
                          ),
                          child: ClipOval(
                            child: NetworkImageBuilder(
                              imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${data.guard?.profileImage}',
                              fit: BoxFit.cover,
                              height: 48,
                              width: 48,
                              placeholderBuilder: (context) => const UserAvatar(),
                            ),
                          ),
                        ),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(data.guard?.name ?? '', style: context.textTheme.titleMedium),
                              const Gap(Spacing.xSmall),
                              Text(data.guard?.email ?? '', style: context.textTheme.titleSmall),
                              const Gap(Spacing.xSmall),
                              CommonDivider(
                                paddingSize: Spacing.none,
                                color: context.colorScheme.outline.applyOpacity(0.1),
                              ),
                            ],
                          ),
                        ),
                        if (canSelect)
                          Checkbox(value: isSelected, onChanged: onChanged),
                      ],
                    ),
                    const Gap(Spacing.xMedium),
                    Text(localizations.employeeDetails, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                    const Gap(Spacing.xSmall),
                    Text('${localizations.employeeType}: ${data.guard?.guardDetails?.guardType?.title ?? '-'}'),
                    Text('${localizations.jobTitle}: ${localizations.securityEmployee}'),
                    Text('${localizations.netSalary}: ${data.payrollSummary?.netSalary.toString() ?? '-'}'),
                    Text('${localizations.payslipReleased}: ${isSalaryGiven ? localizations.yesLabel : localizations.noLabel}'),
                    Text('${localizations.emailSent}: ${isEmailSent ? localizations.yesLabel : localizations.noLabel}'),
                    if (!hasBankDetails)
                      Text(localizations.noBankDetailsCaps, style: context.textTheme.bodyMedium?.copyWith(color: Colors.red)),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class ProcessPayrollShimmer extends StatelessWidget {
  const ProcessPayrollShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          child: Padding(
            padding: EdgeInsets.all(Spacing.normal),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    IconShimmer(),
                    Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          TextShimmer(width: 120),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 160),
                          Gap(Spacing.xSmall),
                          CommonDivider(paddingSize: Spacing.none),
                        ],
                      ),
                    ),
                    IconShimmer(radius: 5,size: 20,),
                    Gap(Spacing.normal),
                  ],
                ),
                Gap(Spacing.medium),
                TextShimmer(width: 200),
                Gap(Spacing.small),
                TextShimmer(width: 180),
                Gap(Spacing.small),
                TextShimmer(width: 160),
                Gap(Spacing.small),
                TextShimmer(width: 150),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

Future<String?> showProcessPayrollGuardTypeFilterDialog({
  required BuildContext context,
  required List<GuardType> guardTypeList,
  String? selectedGuardTypeId,
  VoidCallback? onClearFilter,
}) async {
  final l10n = context.localizations;
  String? tempGuardTypeId = selectedGuardTypeId;

  return showModalBottomSheet<String?>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) {
      return StatefulBuilder(
        builder: (ctx, setState) {
          return CommonFilterBottomSheet(
            title: l10n.filter,
            subtitle: l10n.employeeType,
            onClear: onClearFilter != null
                ? () {
                    onClearFilter();
                    ctx.pop();
                  }
                : null,
            onApply: () => ctx.pop(tempGuardTypeId),
            child: Column(
              spacing: Spacing.medium,
              mainAxisSize: MainAxisSize.min,
              children: [
                InputFieldDecoration(
                  labelText: l10n.employeeType,
                  child: CustomDropDown(
                    items: [l10n.all, ...guardTypeList.map((e) => e.title ?? '')],
                    value: tempGuardTypeId == null
                        ? l10n.all
                        : guardTypeList.firstWhereOrNull((e) => e.id == tempGuardTypeId)?.title ?? l10n.all,
                    onChanged: (value) {
                      setState(() {
                        if (value == l10n.all) {
                          tempGuardTypeId = null;
                        } else {
                          tempGuardTypeId = guardTypeList.firstWhereOrNull((e) => e.title == value)?.id;
                        }
                      });
                    },
                    hintText: l10n.selectEmployeeType,
                  ),
                ),
              ],
            ),
          );
        },
      );
    },
  );
}

class _PayrollWarningIcon extends StatelessWidget {
  const _PayrollWarningIcon();

  static const Color _warningColor = Color(0xFFE6A369);

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 100,
      width: 100,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: _warningColor, width: 4),
      ),
      child: const Center(
        child: Text(
          '!',
          style: TextStyle(
            color: _warningColor,
            fontSize: 60,
            fontWeight: FontWeight.w400,
          ),
        ),
      ),
    );
  }
}

Future<void> showRecalculationRequiredDialog({
  required BuildContext context,
  required ProcessPayrollBloc bloc,
}) {
  return showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (dialogContext) {
      return BlocProvider.value(
        value: bloc,
        child: BlocListener<ProcessPayrollBloc, ProcessPayrollState>(
          listenWhen: (previous, current) =>
              (current.salaryCalculationSucceeded && !previous.salaryCalculationSucceeded) ||
              (current.showMissingNetWageDialog && !previous.showMissingNetWageDialog),
          listener: (context, state) => context.pop(),
          child: const _RecalculationRequiredDialog(),
        ),
      );
    },
  );
}

class _RecalculationRequiredDialog extends StatelessWidget {
  const _RecalculationRequiredDialog();

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return CustomAlertDialog(
      icon: const _PayrollWarningIcon(),
      title: localizations.warning,
      description: localizations.salaryRecalculationRequiredDesc,
      action: BlocBuilder<ProcessPayrollBloc, ProcessPayrollState>(
        builder: (context, state) {
          return Row(
            spacing: Spacing.small,
            children: [
              Flexible(
                child: ElevatedButton(
                  onPressed: state.isCalculatingSalary ? null : () => context.pop(),
                  style: ElevatedButtonSecondaryStyle(context),
                  child: Text(localizations.cancel),
                ),
              ),
              Flexible(
                child: state.isCalculatingSalary
                    ? Container(
                        height: 40,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: context.colorScheme.primary,
                          borderRadius: ShapeBorderRadius.small,
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          spacing: Spacing.xSmall,
                          children: [
                            const LoadingIndicator(size: 20, color: Colors.white),
                            Text(
                              localizations.calculating,
                              style: context.textTheme.labelLarge?.copyWith(color: Colors.white),
                            ),
                          ],
                        ),
                      )
                    : ElevatedButton(
                        onPressed: () => context.read<ProcessPayrollBloc>().add(const CalculateSalary()),
                        style: ElevatedButtonPrimaryStyle(context),
                        child: Text(localizations.calculate),
                      ),
              ),
            ],
          );
        },
      ),
    );
  }
}

Future<void> showPartialReleaseErrorsDialog(
  BuildContext context, {
  required List<BulkPayslipReleaseError> errors,
}) async {
  final localizations = context.localizations;
  final textTheme = context.textTheme;

  await showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (context) {
      return CustomAlertDialog(
        icon: const _PayrollWarningIcon(),
        title: localizations.someSalariesWereNotReleased,
        descriptionWidget: Column(
          spacing: Spacing.small,
          children: errors
              .map(
                (error) => Text.rich(
                  TextSpan(
                    children: [
                      TextSpan(
                        text: '${error.name}: ',
                        style: textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w700),
                      ),
                      TextSpan(
                        text: error.error,
                        style: textTheme.bodyMedium,
                      ),
                    ],
                  ),
                  textAlign: TextAlign.center,
                ),
              )
              .toList(),
        ),
        action: ElevatedButton(
          onPressed: () => context.pop(),
          style: ElevatedButtonPrimaryStyle(context),
          child: Text(localizations.okay),
        ),
      );
    },
  );
}

Future<void> showMissingNetWageDialog(
  BuildContext context, {
  required List<String> names,
}) {
  return showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (context) => _MissingNetWageDialog(names: names),
  );
}

class _MissingNetWageDialog extends StatefulWidget {
  const _MissingNetWageDialog({required this.names});

  final List<String> names;

  @override
  State<_MissingNetWageDialog> createState() => _MissingNetWageDialogState();
}

class _MissingNetWageDialogState extends State<_MissingNetWageDialog> {
  bool _showNames = true;

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final names = widget.names;
    final message = names.length == 1
        ? localizations.netWageMissingOne(names.first)
        : localizations.netWageMissingMany(names.length);

    return CustomAlertDialog(
      icon: const _PayrollWarningIcon(),
      title: localizations.updateSalaryBeforePayroll,
      descriptionWidget: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(message, textAlign: TextAlign.center, style: textTheme.bodyMedium),
          if (names.length > 1) ...[
            const SizedBox(height: Spacing.small),
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: TextButton(
                onPressed: () => setState(() => _showNames = !_showNames),
                style: TextButton.styleFrom(
                  padding: EdgeInsets.zero,
                  minimumSize: Size.zero,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  foregroundColor: colorScheme.onSurface,
                ),
                child: Text(
                  _showNames ? localizations.hideEmployees : localizations.viewEmployees,
                  style: textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600, decoration: TextDecoration.underline),
                ),
              ),
            ),
            if (_showNames) ...[
              const SizedBox(height: Spacing.small),
              LayoutBuilder(
                builder: (context, constraints) {
                  final chipWidth = (constraints.maxWidth - Spacing.small) / 2;
                  return Wrap(
                    spacing: Spacing.small,
                    runSpacing: Spacing.small,
                    children: names
                        .map(
                          (name) => SizedBox(
                            width: chipWidth,
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.small),
                              decoration: BoxDecoration(
                                borderRadius: ShapeBorderRadius.small,
                                border: Border.all(color: colorScheme.onSurface.applyOpacity(0.14)),
                                color: colorScheme.onSurface.applyOpacity(0.08),
                              ),
                              child: Text(name, style: textTheme.bodyMedium),
                            ),
                          ),
                        )
                        .toList(),
                  );
                },
              ),
            ],
          ],
        ],
      ),
      action: ElevatedButton(
        onPressed: () => context.pop(),
        style: ElevatedButtonPrimaryStyle(context),
        child: Text(localizations.okay),
      ),
    );
  }
}

Future<void> showReleasePayslipsConfirmDialog(
  BuildContext context, {
  required VoidCallback onConfirm,
}) async {
  final localizations = context.localizations;

  await showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (context) {
      return CustomAlertDialog(
        icon: const _PayrollWarningIcon(),
        title: localizations.releasePayslips,
        description: localizations.doYouWantToReleasePayslipsForSelectedEmployees,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () => context.pop(),
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  context.pop();
                  onConfirm();
                },
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(localizations.yesRelease),
              ),
            ),
          ],
        ),
      );
    },
  );
}

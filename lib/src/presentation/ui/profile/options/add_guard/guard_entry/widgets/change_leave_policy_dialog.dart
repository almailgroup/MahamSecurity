import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class ChangeLeavePolicyDialog extends StatefulWidget {
  final String newPolicyName;
  final ChangeLeavePolicyPreviewResponse preview;
  final VoidCallback onCancel;
  final void Function(List<LeaveBalanceOverride> overrides) onConfirm;

  const ChangeLeavePolicyDialog({
    super.key,
    required this.newPolicyName,
    required this.preview,
    required this.onCancel,
    required this.onConfirm,
  });

  @override
  State<ChangeLeavePolicyDialog> createState() => _ChangeLeavePolicyDialogState();
}

class _ChangeLeavePolicyDialogState extends State<ChangeLeavePolicyDialog> {
  final Map<String, TextEditingController> _controllers = {};

  @override
  void initState() {
    super.initState();
    final newAllocations = widget.preview.newAllocations ?? [];
    for (final allocation in newAllocations) {
      if (allocation.leaveCode != null) {
        final initialVal = allocation.allocatedDays ?? 0;
        final formatted = initialVal % 1 == 0 ? initialVal.toInt().toString() : initialVal.toString();
        _controllers[allocation.leaveCode!] = TextEditingController(text: formatted);
      }
    }
  }

  @override
  void dispose() {
    for (final controller in _controllers.values) {
      controller.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = context.theme;
    final localizations = context.localizations;
    final size = MediaQuery.of(context).size;

    final newAllocations = widget.preview.newAllocations ?? [];
    final currentSummary = widget.preview.oldLeaveSummary ?? const <LeavePolicySummaryItem>[];
    final nextCodes = (widget.preview.newLeaveSummary ?? const <LeavePolicySummaryItem>[])
        .map((item) => item.leaveCode)
        .whereType<String>()
        .toSet();
    final removedSummary = nextCodes.isEmpty
        ? currentSummary.where((item) {
            final code = item.leaveCode;
            final removedCodes = (widget.preview.removedAllocations ?? const <LeavePolicyPreviewAllocation>[])
                .map((item) => item.leaveCode)
                .whereType<String>()
                .toSet();
            return code != null && removedCodes.contains(code);
          }).toList()
        : currentSummary.where((item) {
            final code = item.leaveCode;
            return code != null && code.isNotEmpty && !nextCodes.contains(code);
          }).toList();
    final lineColor = theme.colorScheme.onPrimaryContainer.applyOpacity(0.45);
    final fieldBorder = BorderSide(color: theme.colorScheme.onPrimaryContainer, width: 1.2);

    BoxDecoration tableDecoration() {
      return BoxDecoration(
        color: theme.colorScheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: lineColor),
      );
    }

    Widget tableDivider() => Divider(height: 1, thickness: 1, color: lineColor);

    String formatVal(double? val) {
      if (val == null) return '0';
      return val % 1 == 0 ? val.toInt().toString() : val.toString();
    }

    Widget buildSectionHeader(String title) {
      return Text(
        title,
        style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700, color: theme.colorScheme.onSurface),
      );
    }

    return Dialog(
      backgroundColor: theme.colorScheme.surface,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      clipBehavior: Clip.antiAlias,
      child: Container(
          constraints: const BoxConstraints(maxWidth: 520, maxHeight: 680),
          width: size.width * 0.95,
          padding: const EdgeInsets.all(Spacing.medium),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Header
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      localizations.changeLeavePolicy,
                      style: theme.textTheme.titleLarge?.copyWith(
                        fontWeight: FontWeight.w800,
                        color: theme.colorScheme.onSurface,
                      ),
                    ),
                  ),
                  Container(
                    decoration: BoxDecoration(color: theme.colorScheme.surfaceContainerHigh, shape: BoxShape.circle),
                    child: IconButton(
                      icon: const Icon(Icons.close, size: 16),
                      onPressed: widget.onCancel,
                      color: theme.colorScheme.onSurfaceVariant,
                      padding: const EdgeInsets.all(8),
                      constraints: const BoxConstraints(),
                    ),
                  ),
                ],
              ),
              const Gap(Spacing.small),
              Text(
                localizations.changeLeavePolicyDesc(widget.newPolicyName),
                style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant, height: 1.4),
              ),
              const Gap(Spacing.medium),

              // Content scroll area
              Expanded(
                child: SingleChildScrollView(
                  physics: const BouncingScrollPhysics(),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      buildSectionHeader(localizations.currentBalances),
                      const Gap(Spacing.small),
                      Container(
                        decoration: tableDecoration(),
                        child: currentSummary.isEmpty
                            ? Padding(
                                padding: const EdgeInsets.all(Spacing.normal),
                                child: Text(
                                  localizations.noLeaveBalancesFound,
                                  style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                                ),
                              )
                            : Column(
                                children: [
                                  Padding(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: Spacing.normal,
                                      vertical: Spacing.small,
                                    ),
                                    child: Row(
                                      children: [
                                        Expanded(
                                          flex: 3,
                                          child: Text(
                                            localizations.leaveType,
                                            style: theme.textTheme.labelMedium?.copyWith(
                                              color: theme.colorScheme.onSurfaceVariant,
                                              fontWeight: FontWeight.w600,
                                              letterSpacing: 0.3,
                                            ),
                                          ),
                                        ),
                                        Expanded(
                                          flex: 2,
                                          child: Text(
                                            localizations.leaveBalanceTaken,
                                            style: theme.textTheme.labelMedium?.copyWith(
                                              color: theme.colorScheme.onSurfaceVariant,
                                              fontWeight: FontWeight.w600,
                                              letterSpacing: 0.3,
                                            ),
                                            textAlign: TextAlign.end,
                                          ),
                                        ),
                                        Expanded(
                                          flex: 2,
                                          child: Text(
                                            localizations.remainingTotal,
                                            style: theme.textTheme.labelMedium?.copyWith(
                                              color: theme.colorScheme.onSurfaceVariant,
                                              fontWeight: FontWeight.w600,
                                              letterSpacing: 0.3,
                                            ),
                                            textAlign: TextAlign.end,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  tableDivider(),
                                  ListView.separated(
                                    shrinkWrap: true,
                                    physics: const NeverScrollableScrollPhysics(),
                                    itemCount: currentSummary.length,
                                    separatorBuilder: (context, index) => tableDivider(),
                                    itemBuilder: (context, index) {
                                      final item = currentSummary[index];
                                      return Padding(
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: Spacing.normal,
                                          vertical: Spacing.medium,
                                        ),
                                        child: Row(
                                          children: [
                                            Expanded(
                                              flex: 3,
                                              child: Column(
                                                crossAxisAlignment: CrossAxisAlignment.start,
                                                children: [
                                                  Text(
                                                    item.leaveName ?? '',
                                                    style: theme.textTheme.bodyMedium?.copyWith(
                                                      fontWeight: FontWeight.w700,
                                                      color: theme.colorScheme.onSurface,
                                                    ),
                                                  ),
                                                  const Gap(2),
                                                  Text(
                                                    item.leaveCode ?? '',
                                                    style: theme.textTheme.bodySmall?.copyWith(
                                                      color: theme.colorScheme.onSurfaceVariant,
                                                      fontWeight: FontWeight.w500,
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ),
                                            Expanded(
                                              flex: 2,
                                              child: Text(
                                                formatVal(item.taken),
                                                style: theme.textTheme.bodyMedium?.copyWith(
                                                  fontWeight: FontWeight.w700,
                                                  color: theme.colorScheme.onSurface,
                                                ),
                                                textAlign: TextAlign.end,
                                              ),
                                            ),
                                            Expanded(
                                              flex: 2,
                                              child: Text(
                                                '${formatVal(item.remaining)}/${formatVal(item.allocated)}',
                                                style: theme.textTheme.bodyMedium?.copyWith(
                                                  fontWeight: FontWeight.w700,
                                                  color: theme.colorScheme.onSurface,
                                                ),
                                                textAlign: TextAlign.end,
                                              ),
                                            ),
                                          ],
                                        ),
                                      );
                                    },
                                  ),
                                ],
                              ),
                      ),
                      const Gap(Spacing.medium),

                      // New Allocations section
                      if (newAllocations.isNotEmpty) ...[
                        buildSectionHeader(localizations.newAllocations),
                        const Gap(Spacing.small),
                        Container(
                          decoration: tableDecoration(),
                          child: Column(
                            children: [
                              // Table Header
                              Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: Spacing.normal,
                                  vertical: Spacing.small,
                                ),
                                child: Row(
                                  children: [
                                    Expanded(
                                      flex: 3,
                                      child: Text(
                                        localizations.leaveType,
                                        style: theme.textTheme.labelMedium?.copyWith(
                                          color: theme.colorScheme.onSurfaceVariant,
                                          fontWeight: FontWeight.w600,
                                          letterSpacing: 0.3,
                                        ),
                                      ),
                                    ),
                                    Expanded(
                                      flex: 2,
                                      child: Text(
                                        localizations.allocatedDays,
                                        style: theme.textTheme.labelMedium?.copyWith(
                                          color: theme.colorScheme.onSurfaceVariant,
                                          fontWeight: FontWeight.w600,
                                          letterSpacing: 0.3,
                                        ),
                                        textAlign: TextAlign.end,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              tableDivider(),
                              // Table Items
                              ListView.separated(
                                shrinkWrap: true,
                                physics: const NeverScrollableScrollPhysics(),
                                itemCount: newAllocations.length,
                                separatorBuilder: (context, index) => tableDivider(),
                                itemBuilder: (context, index) {
                                  final item = newAllocations[index];
                                  final controller = _controllers[item.leaveCode ?? ''];

                                  return Padding(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: Spacing.normal,
                                      vertical: Spacing.medium,
                                    ),
                                    child: Row(
                                      children: [
                                        Expanded(
                                          flex: 3,
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              Text(
                                                item.leaveName ?? '',
                                                style: theme.textTheme.bodyMedium?.copyWith(
                                                  fontWeight: FontWeight.w700,
                                                  color: theme.colorScheme.onSurface,
                                                ),
                                              ),
                                              const Gap(2),
                                              Text(
                                                item.leaveCode ?? '',
                                                style: theme.textTheme.bodySmall?.copyWith(
                                                  color: theme.colorScheme.onSurfaceVariant,
                                                  fontWeight: FontWeight.w500,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                        Expanded(
                                          flex: 2,
                                          child: Align(
                                            alignment: Alignment.centerRight,
                                            child: SizedBox(
                                              width: 80,
                                              height: 38,
                                              child: TextField(
                                                controller: controller,
                                                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                                                textAlign: TextAlign.center,
                                                inputFormatters: const [_AllocatedDaysFormatter()],
                                                decoration: InputDecoration(
                                                  filled: true,
                                                  fillColor: theme.colorScheme.surface,
                                                  contentPadding: const EdgeInsets.symmetric(
                                                    horizontal: 8,
                                                    vertical: 8,
                                                  ),
                                                  border: OutlineInputBorder(
                                                    borderRadius: BorderRadius.circular(6),
                                                    borderSide: fieldBorder,
                                                  ),
                                                  enabledBorder: OutlineInputBorder(
                                                    borderRadius: BorderRadius.circular(6),
                                                    borderSide: fieldBorder,
                                                  ),
                                                  focusedBorder: OutlineInputBorder(
                                                    borderRadius: BorderRadius.circular(6),
                                                    borderSide: BorderSide(
                                                      color: theme.colorScheme.primary,
                                                      width: 1.5,
                                                    ),
                                                  ),
                                                  constraints: const BoxConstraints(),
                                                ),
                                                style: theme.textTheme.bodyMedium?.copyWith(
                                                  color: theme.colorScheme.onSurface,
                                                  fontWeight: FontWeight.w700,
                                                ),
                                              ),
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  );
                                },
                              ),
                            ],
                          ),
                        ),
                        const Gap(Spacing.medium),
                      ],

                      // Removed allocations section
                      if (removedSummary.isNotEmpty) ...[
                        buildSectionHeader(localizations.removedFromNewPolicy),
                        const Gap(4),
                        Text(
                          localizations.removedFromNewPolicyDesc,
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: theme.colorScheme.onSurfaceVariant,
                            height: 1.3,
                          ),
                        ),
                        const Gap(Spacing.small),
                        Container(
                          decoration: tableDecoration(),
                          child: Column(
                            children: [
                              // Table Header
                              Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: Spacing.normal,
                                  vertical: Spacing.small,
                                ),
                                child: Row(
                                  children: [
                                    Expanded(
                                      flex: 3,
                                      child: Text(
                                        localizations.leaveType,
                                        style: theme.textTheme.labelMedium?.copyWith(
                                          color: theme.colorScheme.onSurfaceVariant,
                                          fontWeight: FontWeight.w600,
                                          letterSpacing: 0.3,
                                        ),
                                      ),
                                    ),
                                    Expanded(
                                      flex: 2,
                                      child: Text(
                                        localizations.leaveBalanceTaken,
                                        style: theme.textTheme.labelMedium?.copyWith(
                                          color: theme.colorScheme.onSurfaceVariant,
                                          fontWeight: FontWeight.w600,
                                          letterSpacing: 0.3,
                                        ),
                                        textAlign: TextAlign.end,
                                      ),
                                    ),
                                    Expanded(
                                      flex: 2,
                                      child: Text(
                                        localizations.remainingTotal,
                                        style: theme.textTheme.labelMedium?.copyWith(
                                          color: theme.colorScheme.onSurfaceVariant,
                                          fontWeight: FontWeight.w600,
                                          letterSpacing: 0.3,
                                        ),
                                        textAlign: TextAlign.end,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              tableDivider(),
                              // Table Items
                              ListView.separated(
                                shrinkWrap: true,
                                physics: const NeverScrollableScrollPhysics(),
                                itemCount: removedSummary.length,
                                separatorBuilder: (context, index) => tableDivider(),
                                itemBuilder: (context, index) {
                                  final item = removedSummary[index];
                                  return Padding(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: Spacing.normal,
                                      vertical: Spacing.medium,
                                    ),
                                    child: Row(
                                      children: [
                                        Expanded(
                                          flex: 3,
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              Text(
                                                item.leaveName ?? '',
                                                style: theme.textTheme.bodyMedium?.copyWith(
                                                  fontWeight: FontWeight.w700,
                                                  color: theme.colorScheme.onSurface,
                                                ),
                                              ),
                                              const Gap(2),
                                              Text(
                                                item.leaveCode ?? '',
                                                style: theme.textTheme.bodySmall?.copyWith(
                                                  color: theme.colorScheme.onSurfaceVariant,
                                                  fontWeight: FontWeight.w500,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                        Expanded(
                                          flex: 2,
                                          child: Text(
                                            formatVal(item.taken),
                                            style: theme.textTheme.bodyMedium?.copyWith(
                                              fontWeight: FontWeight.w700,
                                              color: theme.colorScheme.onSurface,
                                            ),
                                            textAlign: TextAlign.end,
                                          ),
                                        ),
                                        Expanded(
                                          flex: 2,
                                          child: Text(
                                            '${formatVal(item.remaining)}/${formatVal(item.allocated)}',
                                            style: theme.textTheme.bodyMedium?.copyWith(
                                              fontWeight: FontWeight.w700,
                                              color: theme.colorScheme.onSurface,
                                            ),
                                            textAlign: TextAlign.end,
                                          ),
                                        ),
                                      ],
                                    ),
                                  );
                                },
                              ),
                            ],
                          ),
                        ),
                        const Gap(Spacing.medium),
                      ],
                    ],
                  ),
                ),
              ),

              const Gap(Spacing.medium),
              tableDivider(),
              const Gap(Spacing.medium),

              // Footer buttons
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  OutlinedButton(
                    onPressed: widget.onCancel,
                    style: OutlinedButton.styleFrom(
                      foregroundColor: theme.colorScheme.onSurface,
                      side: BorderSide(color: theme.colorScheme.onPrimaryContainer),
                      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                      minimumSize: const Size(100, 40),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                    ),
                    child: Text(
                      localizations.cancel,
                      style: theme.textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w700),
                    ),
                  ),
                  const Gap(12),
                  ElevatedButton(
                    onPressed: () {
                      final List<LeaveBalanceOverride> overrides = [];
                      _controllers.forEach((code, controller) {
                        final val = double.tryParse(controller.text) ?? 0.0;
                        overrides.add(LeaveBalanceOverride(leaveCode: code, allocatedDays: val));
                      });
                      widget.onConfirm(overrides);
                    },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: theme.colorScheme.onSurface,
                      foregroundColor: theme.colorScheme.surface,
                      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                      minimumSize: const Size(120, 40),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      elevation: 0,
                    ),
                    child: Text(
                      localizations.confirmPolicyChange,
                      style: theme.textTheme.labelLarge?.copyWith(
                        fontWeight: FontWeight.w800,
                        color: theme.colorScheme.surface,
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
    );
  }
}

class _AllocatedDaysFormatter extends TextInputFormatter {
  const _AllocatedDaysFormatter();

  static final RegExp _pattern = RegExp(r'^\d*\.?\d*$');

  @override
  TextEditingValue formatEditUpdate(TextEditingValue oldValue, TextEditingValue newValue) {
    if (newValue.text.isEmpty || _pattern.hasMatch(newValue.text)) return newValue;
    return oldValue;
  }
}

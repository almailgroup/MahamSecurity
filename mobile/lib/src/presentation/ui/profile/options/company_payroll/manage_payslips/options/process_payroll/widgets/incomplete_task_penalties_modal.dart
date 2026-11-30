import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/incomplete_task_penalty_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/process_payroll/logic/process_payroll_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/process_payroll/logic/process_payroll_event.dart';
import 'package:security_saas/src/utils/input_formatters.dart';

Future<void> showIncompleteTasksModal(BuildContext context, {required ProcessPayrollBloc bloc}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    isDismissible: false,
    enableDrag: false,
    builder: (_) => BlocProvider.value(value: bloc, child: const _IncompleteTasksSheet()),
  );
}

class _IncompleteTasksSheet extends StatefulWidget {
  const _IncompleteTasksSheet();

  @override
  State<_IncompleteTasksSheet> createState() => _IncompleteTasksSheetState();
}

class _IncompleteTasksSheetState extends State<_IncompleteTasksSheet> {
  final Map<String, bool?> _applyDecisions = {};
  final Map<String, String?> _choiceErrors = {};
  final Map<String, TextEditingController> _amountControllers = {};
  final Map<String, TextEditingController> _commentControllers = {};
  final _formKey = GlobalKey<FormState>();

  @override
  void dispose() {
    for (final c in _amountControllers.values) {
      c.dispose();
    }
    for (final c in _commentControllers.values) {
      c.dispose();
    }
    super.dispose();
  }

  void _submit() {
    final bloc = context.read<ProcessPayrollBloc>();
    final tasks = bloc.state.incompleteTasks;

    bool hasError = false;
    setState(() {
      for (final IncompleteTaskPenaltyModel task in tasks) {
        final taskId = task.id;
        if (_applyDecisions[taskId] == null) {
          _choiceErrors[taskId] = context.localizations.penaltyPleaseChooseApplyOrSkip;
          hasError = true;
        } else {
          _choiceErrors[taskId] = null;
        }
      }
    });

    if (hasError) return;

    if (!(_formKey.currentState?.validate() ?? false)) return;

    final decisions = tasks.map((task) {
      final taskId = task.id;
      final apply = _applyDecisions[taskId] ?? false;
      return IncompleteTaskDecision(
        scheduledTaskId: taskId,
        applyPenalty: apply,
        penaltyAmount: apply ? num.tryParse(_amountControllers[taskId]?.text.trim() ?? '') : null,
        comments: apply ? _commentControllers[taskId]?.text.trim() : null,
      );
    }).toList();

    bloc.add(SubmitIncompleteTaskDecisions(decisions));
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    final bloc = context.read<ProcessPayrollBloc>();
    final tasks = bloc.state.incompleteTasks;

    return PopScope(
      canPop: false,
      child: Padding(
        padding: EdgeInsets.only(bottom: bottomInset),
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.all(Spacing.large),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      l10n.incompleteTaskPenaltiesTitle,
                      style: context.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close),
                    onPressed: () {
                      bloc.add(const CloseIncompleteTasksModal());
                      Navigator.of(context).pop();
                    },
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    l10n.incompleteTaskPenaltiesDescription,
                    style: context.textTheme.bodyMedium?.copyWith(color: context.theme.hintColor),
                  ),
                  const Gap(Spacing.small),
                  Builder(
                    builder: (context) {
                      final pendingCount = tasks.where((t) => _applyDecisions[t.id] == null).length;
                      return Text(
                        l10n.incompleteTasksPendingCount(tasks.length.toString(), pendingCount.toString()),
                        style: context.textTheme.labelMedium?.copyWith(
                          fontWeight: FontWeight.bold,
                          color: context.theme.hintColor,
                        ),
                      );
                    },
                  ),
                  const Gap(Spacing.large),
                ],
              ),
            ),
            Expanded(
              child: Form(
                key: _formKey,
                child: ListView.separated(
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                  itemCount: tasks.length,
                  separatorBuilder: (_, _) => const Gap(Spacing.large),
                  itemBuilder: (context, index) {
                    final task = tasks[index];
                    final taskId = task.id;
                    final apply = _applyDecisions[taskId];

                    _amountControllers.putIfAbsent(taskId, TextEditingController.new);
                    _commentControllers.putIfAbsent(taskId, TextEditingController.new);

                    return Card(
                      elevation: 0,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(8),
                        side: BorderSide(color: context.theme.dividerColor),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(Spacing.normal),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Text(
                              task.guardName ?? '',
                              style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.bold),
                            ),
                            const Gap(Spacing.small),
                            Text(
                              task.taskTitle ?? '',
                              style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                            ),
                            if (task.startDate != null)
                              Text(
                                task.startDate!.dateFormat('dd MMM yyyy'),
                                style: context.textTheme.bodySmall?.copyWith(color: context.theme.hintColor),
                              ),
                            const Gap(Spacing.normal),
                            Row(
                              children: [
                                Expanded(
                                  child: OutlinedButton(
                                    style: apply == true
                                        ? OutlinedButton.styleFrom(
                                            backgroundColor: context.theme.colorScheme.error.withValues(alpha: 0.1),
                                            foregroundColor: context.theme.colorScheme.error,
                                            side: BorderSide(color: context.theme.colorScheme.error),
                                          )
                                        : OutlinedButton.styleFrom(
                                            foregroundColor: context.theme.hintColor,
                                            side: BorderSide(color: context.theme.dividerColor),
                                          ),
                                    onPressed: () {
                                      setState(() {
                                        _applyDecisions[taskId] = true;
                                        _choiceErrors[taskId] = null;
                                      });
                                    },
                                    child: Text(l10n.applyPenaltyButtonLabel),
                                  ),
                                ),
                                const Gap(Spacing.small),
                                Expanded(
                                  child: OutlinedButton(
                                    style: apply == false
                                        ? OutlinedButton.styleFrom(
                                            backgroundColor: Colors.green.withValues(alpha: 0.1),
                                            foregroundColor: Colors.green,
                                            side: const BorderSide(color: Colors.green),
                                          )
                                        : OutlinedButton.styleFrom(
                                            foregroundColor: context.theme.hintColor,
                                            side: BorderSide(color: context.theme.dividerColor),
                                          ),
                                    onPressed: () {
                                      setState(() {
                                        _applyDecisions[taskId] = false;
                                        _choiceErrors[taskId] = null;
                                      });
                                    },
                                    child: Text(l10n.doNotApplyPenaltyButtonLabel),
                                  ),
                                ),
                              ],
                            ),
                            if (_choiceErrors[taskId] != null) ...[
                              const Gap(Spacing.small),
                              Text(
                                _choiceErrors[taskId]!,
                                style: context.textTheme.labelMedium?.copyWith(
                                  color: context.theme.colorScheme.error,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ],
                            if (apply == true) ...[
                              const Gap(Spacing.normal),
                              InputFieldDecoration(
                                labelText: '${l10n.penaltyAmountLabel} *',
                                child: CommonTextField(
                                  controller: _amountControllers[taskId]!,
                                  fillColor: Colors.transparent,
                                  border: OutlineInputBorder(
                                    borderRadius: BorderRadius.circular(8),
                                    borderSide: BorderSide(color: context.theme.dividerColor),
                                  ),
                                  enabledBorder: OutlineInputBorder(
                                    borderRadius: BorderRadius.circular(8),
                                    borderSide: BorderSide(color: context.theme.dividerColor),
                                  ),
                                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                                  inputFormatters: [DecimalTextInputFormatter(decimalRange: 2)],
                                  validator: (value) {
                                    final trimmed = value?.trim() ?? '';
                                    if (trimmed.isEmpty) return l10n.penaltyPleaseEnterAmount;
                                    final amount = num.tryParse(trimmed);
                                    if (amount == null) return l10n.penaltyEnterValidAmount;
                                    if (amount <= 0 || amount > 99999.99) return l10n.penaltyAmountRangeError;
                                    return null;
                                  },
                                ),
                              ),
                              const Gap(Spacing.normal),
                              InputFieldDecoration(
                                labelText: '${l10n.penaltyComments} *',
                                child: CommonTextField(
                                  controller: _commentControllers[taskId]!,
                                  fillColor: Colors.transparent,
                                  border: OutlineInputBorder(
                                    borderRadius: BorderRadius.circular(8),
                                    borderSide: BorderSide(color: context.theme.dividerColor),
                                  ),
                                  enabledBorder: OutlineInputBorder(
                                    borderRadius: BorderRadius.circular(8),
                                    borderSide: BorderSide(color: context.theme.dividerColor),
                                  ),
                                  keyboardType: TextInputType.multiline,
                                  maxLines: 3,
                                  textInputAction: TextInputAction.newline,
                                  validator: (value) {
                                    if (value == null || value.trim().isEmpty) {
                                      return l10n.penaltyPleaseEnterComments;
                                    }
                                    if (value.trim().length < 5) {
                                      return l10n.penaltyCommentsMinLength;
                                    }
                                    return null;
                                  },
                                ),
                              ),
                            ] else if (apply == false) ...[
                              const Gap(Spacing.normal),
                              Text(
                                l10n.penaltySkippedNotice,
                                style: context.textTheme.bodySmall?.copyWith(color: context.theme.hintColor),
                              ),
                            ] else ...[
                              const Gap(Spacing.normal),
                            ],
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(Spacing.large).copyWith(bottom: context.bottomPadding),
              child: IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        style: OutlinedButtonNeutralStyle(context),
                        onPressed: () {
                          bloc.add(const CloseIncompleteTasksModal());
                        },
                        child: Text(l10n.cancel),
                      ),
                    ),
                    const Gap(Spacing.normal),
                    Expanded(
                      flex: 2,
                      child: ElevatedButton(
                        style: ElevatedButtonPrimaryStyle(context),
                        onPressed: _submit,
                        child: Text(l10n.saveAndContinueReleaseButtonLabel),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

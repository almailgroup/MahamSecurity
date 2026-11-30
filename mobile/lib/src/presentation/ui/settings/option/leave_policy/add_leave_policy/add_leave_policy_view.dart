import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'logic/add_leave_policy_cubit.dart';
import 'logic/add_leave_policy_state.dart';

class AddLeavePolicyView extends StatelessWidget {
  final CustomLeavePolicy? initialPolicy;

  const AddLeavePolicyView({super.key, this.initialPolicy});

  void _onStatusChanged(BuildContext context, AddLeavePolicyState state) {
    final localizations = context.localizations;
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: localizations.leavePolicySavedSuccess);
      if (context.mounted) context.pop(true);
    } else if (state.status case ProgressStatusFailed<bool>(:final error)) {
      if (error is String) {
        final displayMessage = switch (error) {
          'calendarPolicyAlreadyExists' => localizations.calendarPolicyAlreadyExists,
          'financialPolicyAlreadyExists' => localizations.financialPolicyAlreadyExists,
          'anniversaryPolicyAlreadyExists' => localizations.anniversaryPolicyAlreadyExists,
          'policyAlreadyExists' => localizations.policyAlreadyExists,
          _ => null,
        };
        if (displayMessage != null) {
          showErrorMessage(context: context, content: displayMessage);
        }
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AddLeavePolicyCubit(
        initialPolicy: initialPolicy,
        companyRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<AddLeavePolicyCubit, AddLeavePolicyState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: const _AddLeavePolicyView(),
      ),
    );
  }
}

class _AddLeavePolicyView extends StatefulWidget {
  const _AddLeavePolicyView();

  @override
  State<_AddLeavePolicyView> createState() => _AddLeavePolicyViewState();
}

class _AddLeavePolicyViewState extends State<_AddLeavePolicyView> {
  static const _yearTypes = ['Calendar year', 'Financial year', 'Anniversary'];

  late final TextEditingController _policyNameController;
  late final TextEditingController _startDateController;
  late final TextEditingController _endDateController;

  @override
  void initState() {
    super.initState();
    final state = context.read<AddLeavePolicyCubit>().state;
    _policyNameController = TextEditingController(text: state.policyName);
    _startDateController = TextEditingController(text: state.startDate);
    _endDateController = TextEditingController(text: state.endDate);
  }

  @override
  void dispose() {
    _policyNameController.dispose();
    _startDateController.dispose();
    _endDateController.dispose();
    super.dispose();
  }

  Future<void> _pickStartDate() async {
    final cubit = context.read<AddLeavePolicyCubit>();
    final initialDate = _parseDate(cubit.state.startDate) ?? DateTime.now();
    final pickedDate = await showDatePicker(
      context: context,
      initialDate: initialDate,
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
    );
    if (pickedDate == null || !mounted) return;

    final formattedDate = DateFormat('dd/MM/yyyy').format(pickedDate);
    _startDateController.text = formattedDate;
    cubit.updateStartDate(formattedDate);
  }

  DateTime? _parseDate(String? value) {
    if (value == null || value.isEmpty) return null;
    try {
      return DateFormat('dd/MM/yyyy').parseStrict(value);
    } catch (_) {
      return null;
    }
  }

  Future<void> _openLeaveTypeScreen() async {
    final result = await Navigator.of(
      context,
    ).push<LeaveTypeConfig>(MaterialPageRoute(builder: (_) => const AddLeaveTypeScreen()));
    if (result == null || !mounted) return;

    context.read<AddLeavePolicyCubit>().addLeaveType(result);
  }

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<AddLeavePolicyCubit>();
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    final localizations = context.localizations;

    return Scaffold(
      appBar: CustomAppBar(
        title: cubit.state.existingPolicy == null ? localizations.addLeavePolicy : localizations.editLeavePolicy,
      ),
      body: SafeArea(
        child: BlocBuilder<AddLeavePolicyCubit, AddLeavePolicyState>(
          builder: (context, state) {
            if (_endDateController.text != (state.endDate ?? '')) {
              _endDateController.text = state.endDate ?? '';
            }

            return Scrollbar(
              child: CustomScrollView(
                slivers: [
                  SliverPadding(
                    padding: const EdgeInsets.all(Spacing.large),
                    sliver: SliverToBoxAdapter(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          _WarningBanner(colorScheme: colorScheme),
                          const Gap(Spacing.large),

                          // ── General Information Card ──────────────────────
                          _SectionCard(
                            icon: Icons.description_outlined,
                            title: localizations.policyDetails,
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                LayoutBuilder(
                                  builder: (context, constraints) {
                                    final isWide = constraints.maxWidth >= 820;
                                    final fields = [
                                      InputFieldDecoration(
                                        labelText: localizations.policyName,
                                        isRequired: true,
                                        child: CommonTextField(
                                          controller: _policyNameController,
                                          hintText: localizations.enterPolicyName,
                                          textCapitalization: TextCapitalization.words,
                                          onChanged: cubit.updatePolicyName,
                                        ),
                                      ),
                                      InputFieldDecoration(
                                        labelText: localizations.appliesTo,
                                        isRequired: true,
                                        child: CustomDropDown<int>(
                                          items: const [1, 2, 3],
                                          value: state.applicableFor,
                                          hintText: localizations.selectAppliesTo,
                                          itemModel: (value) => switch (value) {
                                            1 => localizations.employee,
                                            2 => localizations.site,
                                            3 => localizations.both,
                                            _ => '',
                                          },
                                          onChanged: cubit.updateApplicableFor,
                                        ),
                                      ),
                                      InputFieldDecoration(
                                        labelText: localizations.leaveYearType,
                                        isRequired: true,
                                        child: CustomDropDown<String>(
                                          items: _yearTypes,
                                          value: state.leaveYearType,
                                          itemModel: (value) => switch (value) {
                                            'Calendar year' => localizations.calendarYear,
                                            'Financial year' => localizations.financialYear,
                                            'Anniversary' => localizations.anniversaryYear,
                                            _ => value ?? '',
                                          },
                                          onChanged: (value) {
                                            cubit.updateLeaveYearType(value);
                                            if (value != 'Financial year') {
                                              _startDateController.clear();
                                              _endDateController.clear();
                                            }
                                          },
                                          hintText: localizations.selectYearType,
                                        ),
                                      ),
                                    ];

                                    if (!isWide) {
                                      return Column(
                                        children: [
                                          for (var index = 0; index < fields.length; index++) ...[
                                            if (index > 0) const Gap(Spacing.large),
                                            fields[index],
                                          ],
                                        ],
                                      );
                                    }

                                    return Row(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        for (var index = 0; index < fields.length; index++) ...[
                                          if (index > 0) const Gap(Spacing.large),
                                          Expanded(child: fields[index]),
                                        ],
                                      ],
                                    );
                                  },
                                ),
                                if (state.leaveYearType == 'Financial year') ...[
                                  const Gap(Spacing.medium),
                                  LayoutBuilder(
                                    builder: (context, constraints) {
                                      final isWide = constraints.maxWidth >= 820;
                                      final fields = [
                                        InputFieldDecoration(
                                          labelText: localizations.startDate,
                                          isRequired: true,
                                          child: CommonTextField(
                                            controller: _startDateController,
                                            hintText: 'DD/MM/YYYY',
                                            readOnly: true,
                                            suffixIcon: const Icon(Icons.calendar_month),
                                            onTap: _pickStartDate,
                                          ),
                                        ),
                                        InputFieldDecoration(
                                          labelText: localizations.endDateAuto,
                                          child: CommonTextField(
                                            controller: _endDateController,
                                            hintText: localizations.autoCalculated,
                                            readOnly: true,
                                          ),
                                        ),
                                      ];

                                      if (!isWide) {
                                        return Column(children: [fields.first, const Gap(Spacing.large), fields.last]);
                                      }

                                      return Row(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Expanded(child: fields.first),
                                          const Gap(Spacing.large),
                                          Expanded(child: fields.last),
                                        ],
                                      );
                                    },
                                  ),
                                ],
                              ],
                            ),
                          ),

                          const Gap(Spacing.large),

                          // ── Leave Types Card ──────────────────────────────
                          _SectionCard(
                            icon: Icons.event_note_outlined,
                            title: localizations.leaveTypes,
                            trailing: ElevatedButton.icon(
                              style: ElevatedButtonPrimaryStyle(context, expanded: false),
                              onPressed: _openLeaveTypeScreen,
                              icon: const Icon(Icons.add, size: 16),
                              label: Text(localizations.addType),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                if (state.isLoading)
                                  const Center(
                                    child: Padding(
                                      padding: EdgeInsets.symmetric(vertical: Spacing.large),
                                      child: CircularProgressIndicator(),
                                    ),
                                  )
                                else if (state.leaveTypes.isEmpty)
                                  _EmptyLeaveTypeBox(colorScheme: colorScheme, textTheme: textTheme)
                                else
                                  ...state.leaveTypes.map(
                                    (leaveType) {
                                      final index = state.leaveTypes.indexOf(leaveType);
                                      return TweenAnimationBuilder<double>(
                                        duration: Duration(milliseconds: 350 + (index * 50).clamp(0, 300)),
                                        tween: Tween(begin: 0.0, end: 1.0),
                                        builder: (context, value, child) {
                                          return Opacity(
                                            opacity: value,
                                            child: Transform.translate(
                                              offset: Offset(0, 15 * (1 - value)),
                                              child: child,
                                            ),
                                          );
                                        },
                                        child: Padding(
                                          padding: const EdgeInsets.only(bottom: Spacing.normal),
                                          child: _LeaveTypeSummaryCard(
                                            leaveType: leaveType,
                                            onDelete: () => cubit.deleteLeaveType(leaveType.id),
                                          ),
                                        ),
                                      );
                                    },
                                  ),
                              ],
                            ),
                          ),

                          const Gap(Spacing.xxLarge),

                          SizedBox(
                            width: double.infinity,
                            child: ElevatedButton(
                              style: ElevatedButtonPrimaryStyle(context),
                              onPressed: state.isValid ? cubit.savePolicy : null,
                              child: Text(
                                cubit.state.existingPolicy == null
                                    ? localizations.addLeavePolicy
                                    : localizations.savePolicy,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}

class _WarningBanner extends StatelessWidget {
  const _WarningBanner({required this.colorScheme});

  final ColorScheme colorScheme;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.small),
      decoration: BoxDecoration(
        color: Colors.amber.applyOpacity(0.08),
        border: Border.all(color: Colors.amber.applyOpacity(0.5)),
        borderRadius: ShapeBorderRadius.small,
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(Icons.info_outline, color: Colors.amber, size: 20),
          const Gap(Spacing.small),
          Expanded(
            child: Text(
              context.localizations.onceCreatedPolicyCannotBeEdited,
              style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface),
            ),
          ),
        ],
      ),
    );
  }
}

class _SectionCard extends StatelessWidget {
  const _SectionCard({required this.icon, required this.title, required this.child, this.trailing});

  final IconData icon;
  final String title;
  final Widget child;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;

    return Container(
      decoration: BoxDecoration(
        color: colorScheme.surface,
        borderRadius: ShapeBorderRadius.medium,
        border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.5)),
        boxShadow: [
          BoxShadow(color: colorScheme.shadow.applyOpacity(0.03), blurRadius: 10, offset: const Offset(0, 4)),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(Spacing.large),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 3.5,
                  height: 16,
                  decoration: BoxDecoration(color: colorScheme.onPrimaryContainer, borderRadius: BorderRadius.circular(1.5)),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: Text(
                    title,
                    style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w800, fontSize: 14.00),
                  ),
                ),
                ?trailing,
              ],
            ),
            const CommonDivider(),
            child,
          ],
        ),
      ),
    );
  }
}

class _EmptyLeaveTypeBox extends StatelessWidget {
  const _EmptyLeaveTypeBox({required this.colorScheme, required this.textTheme});

  final ColorScheme colorScheme;
  final TextTheme textTheme;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(Spacing.xxLarge),
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainerHighest.applyOpacity(0.3),
        border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.16), style: BorderStyle.solid),
        borderRadius: ShapeBorderRadius.medium,
      ),
      child: Column(
        children: [
          Icon(Icons.event_busy_outlined, size: 32, color: colorScheme.onPrimaryContainer),
          const Gap(Spacing.small),
          Text(
            context.localizations.noLeaveTypesAddedYet,
            style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface.applyOpacity(0.6)),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }
}

class _LeaveTypeSummaryCard extends StatelessWidget {
  const _LeaveTypeSummaryCard({required this.leaveType, required this.onDelete});

  final LeaveTypeConfig leaveType;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    final localizations = context.localizations;

    return Container(
      decoration: BoxDecoration(
        color: colorScheme.surface,
        borderRadius: ShapeBorderRadius.medium,
        border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.5)),
        boxShadow: [
          BoxShadow(color: colorScheme.shadow.applyOpacity(0.03), blurRadius: 10, offset: const Offset(0, 4)),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header Row
          Padding(
            padding: const EdgeInsets.all(Spacing.normal),
            child: Row(
              children: [
                Container(
                  width: 3.5,
                  height: 16,
                  decoration: BoxDecoration(
                    color: leaveType.isPaid ? StatusColor.of(context).inProgress : StatusColor.of(context).warning,
                    borderRadius: BorderRadius.circular(1.5),
                  ),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: Wrap(
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: Spacing.small,
                    runSpacing: Spacing.xSmall,
                    children: [
                      Text(
                        leaveType.name,
                        style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w800, fontSize: 14.00),
                      ),
                      if (leaveType.code.isNotEmpty) _Pill(label: leaveType.code),
                      _Pill(
                        label: leaveType.isPaid ? localizations.paidLabel : localizations.unpaidLabel,
                        color: leaveType.isPaid ? StatusColor.of(context).inProgress : StatusColor.of(context).warning,
                      ),
                      _Pill(
                        label: leaveType.isActive ? localizations.active : localizations.inactive,
                        color: leaveType.isActive ? StatusColor.of(context).success : colorScheme.error,
                      ),
                    ],
                  ),
                ),
                const Gap(Spacing.small),
                InkWell(
                  onTap: onDelete,
                  borderRadius: ShapeBorderRadius.small,
                  child: Padding(
                    padding: const EdgeInsets.all(Spacing.small),
                    child: Icon(Icons.delete_outline, size: 20, color: colorScheme.error),
                  ),
                ),
              ],
            ),
          ),
          const CommonDivider(),
          // Content
          Padding(
            padding: const EdgeInsets.only(
              left: Spacing.normal,
              right: Spacing.normal,
              bottom: Spacing.normal,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: Spacing.xxLarge,
                  runSpacing: Spacing.normal,
                  children: [
                    _Metric(label: localizations.daysPerYear, value: leaveType.totalLeaves.toString()),
                    _Metric(
                      label: localizations.eligibleAfter,
                      value: '${leaveType.eligibleAfterDays} ${localizations.days}',
                    ),
                    _Metric(
                      label: localizations.carryForward,
                      value: '${leaveType.carryForwardDays} ${localizations.days}',
                    ),
                    _Metric(
                      label: localizations.medicalDoc,
                      value: leaveType.requiresMedicalDocument ? localizations.yesLabel : localizations.noLabel,
                    ),
                    _Metric(
                      label: localizations.advanceNotice,
                      value: leaveType.requiresAdvanceNotice ? localizations.yesLabel : localizations.noLabel,
                    ),
                  ],
                ),
                if (leaveType.noticeRules.isNotEmpty) ...[
                  const Gap(Spacing.normal),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(Spacing.small),
                    decoration: BoxDecoration(
                      color: colorScheme.primary.applyOpacity(0.04),
                      borderRadius: ShapeBorderRadius.small,
                      border: Border.all(color: colorScheme.primary.applyOpacity(0.12)),
                    ),
                    child: Wrap(
                      spacing: Spacing.xSmall,
                      runSpacing: Spacing.xSmall,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        Icon(Icons.schedule_outlined, size: 14, color: colorScheme.primary),
                        const Gap(4),
                        Text(
                          localizations.noticeRulesColon,
                          style: textTheme.bodySmall?.copyWith(
                            fontWeight: FontWeight.w700,
                            color: colorScheme.onSurface,
                          ),
                        ),
                        const Gap(4),
                        ...leaveType.noticeRules.map(
                          (rule) => _Pill(
                            label: localizations.leaveNoticeRuleValue(rule.leaveDays, rule.applyBeforeDays),
                            color: colorScheme.primary,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Metric extends StatelessWidget {
  const _Metric({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 140,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: context.textTheme.labelSmall?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.5)),
          ),
          const Gap(2),
          Text(value, style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }
}

class _Pill extends StatelessWidget {
  const _Pill({required this.label, this.color});

  final String label;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final effectiveColor = color ?? context.colorScheme.onPrimaryContainer;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 2),
      decoration: BoxDecoration(
        color: effectiveColor.applyOpacity(0.12),
        border: Border.all(color: effectiveColor.applyOpacity(0.3)),
        borderRadius: ShapeBorderRadius.large,
      ),
      child: Text(
        label,
        style: context.textTheme.labelSmall?.copyWith(color: effectiveColor, fontWeight: FontWeight.w700),
      ),
    );
  }
}

class AddLeaveTypeScreen extends StatefulWidget {
  const AddLeaveTypeScreen({super.key, this.leaveType});

  final LeaveTypeConfig? leaveType;

  @override
  State<AddLeaveTypeScreen> createState() => _AddLeaveTypeScreenState();
}

class _AddLeaveTypeScreenState extends State<AddLeaveTypeScreen> {
  late final TextEditingController _nameController;
  late final TextEditingController _codeController;
  late final TextEditingController _eligibleAfterController;
  late final TextEditingController _daysController;
  late final TextEditingController _carryForwardController;
  late final List<TextEditingController> _leaveDaysControllers;
  late final List<TextEditingController> _applyBeforeControllers;

  late final FocusNode _nameFocusNode;
  late final FocusNode _codeFocusNode;
  late final FocusNode _daysFocusNode;
  late final FocusNode _eligibleAfterFocusNode;
  late final FocusNode _carryForwardFocusNode;
  late final List<FocusNode> _leaveDaysFocusNodes;
  late final List<FocusNode> _applyBeforeFocusNodes;
  
  String _status = 'Active';
  String _paidType = 'Paid';
  String _medicalDocument = 'No';
  String _advanceNotice = 'No';
  bool _submitted = false;

  @override
  void initState() {
    super.initState();
    final leaveType = widget.leaveType;
    _nameController = TextEditingController(text: leaveType?.name);
    _codeController = TextEditingController(text: leaveType?.code);
    _eligibleAfterController = TextEditingController(text: (leaveType?.eligibleAfterDays ?? 0).toString());
    _daysController = TextEditingController(text:( leaveType?.totalLeaves?? 0).toString());
    _carryForwardController = TextEditingController(text: (leaveType?.carryForwardDays ?? 0).toString());

    _nameFocusNode = FocusNode();
    _codeFocusNode = FocusNode();
    _daysFocusNode = FocusNode();
    _eligibleAfterFocusNode = FocusNode();
    _carryForwardFocusNode = FocusNode();

    final rules = leaveType?.noticeRules ?? [];
    if (rules.isEmpty) {
      _leaveDaysControllers = [TextEditingController()];
      _applyBeforeControllers = [TextEditingController()];
      _leaveDaysFocusNodes = [FocusNode()];
      _applyBeforeFocusNodes = [FocusNode()];
    } else {
      _leaveDaysControllers = rules.map((r) => TextEditingController(text: r.leaveDays.toString())).toList();
      _applyBeforeControllers = rules.map((r) => TextEditingController(text: r.applyBeforeDays.toString())).toList();
      _leaveDaysFocusNodes = rules.map((_) => FocusNode()).toList();
      _applyBeforeFocusNodes = rules.map((_) => FocusNode()).toList();
    }

    _status = (leaveType?.isActive ?? true) ? 'Active' : 'Inactive';
    _paidType = (leaveType?.isPaid ?? true) ? 'Paid' : 'Unpaid';
    _medicalDocument = (leaveType?.requiresMedicalDocument ?? false) ? 'Yes' : 'No';
    _advanceNotice = (leaveType?.requiresAdvanceNotice ?? false) ? 'Yes' : 'No';
  }

  @override
  void dispose() {
    _nameController.dispose();
    _codeController.dispose();
    _eligibleAfterController.dispose();
    _daysController.dispose();
    _carryForwardController.dispose();
    _nameFocusNode.dispose();
    _codeFocusNode.dispose();
    _daysFocusNode.dispose();
    _eligibleAfterFocusNode.dispose();
    _carryForwardFocusNode.dispose();
    for (final c in _leaveDaysControllers) {
      c.dispose();
    }
    for (final c in _applyBeforeControllers) {
      c.dispose();
    }
    for (final f in _leaveDaysFocusNodes) {
      f.dispose();
    }
    for (final f in _applyBeforeFocusNodes) {
      f.dispose();
    }
    super.dispose();
  }

  void _submit() {
    setState(() => _submitted = true);
    final name = _nameController.text.trim();
    final totalDays = int.tryParse(_daysController.text.trim());
    if (name.isEmpty || totalDays == null || totalDays <= 0) return;

    final noticeRules = <NoticeRuleConfig>[];
    if (_advanceNotice == 'Yes') {
      for (int i = 0; i < _leaveDaysControllers.length; i++) {
        final leaveDays = int.tryParse(_leaveDaysControllers[i].text.trim());
        final applyBeforeDays = int.tryParse(_applyBeforeControllers[i].text.trim());
        if (leaveDays != null && applyBeforeDays != null) {
          noticeRules.add(NoticeRuleConfig(leaveDays: leaveDays, applyBeforeDays: applyBeforeDays));
        }
      }
    }

    Navigator.of(context).pop(
      LeaveTypeConfig(
        id: widget.leaveType?.id ?? DateTime.now().microsecondsSinceEpoch.toString(),
        name: name,
        code: _codeController.text.trim().toUpperCase(),
        isActive: _status == 'Active',
        isPaid: _paidType == 'Paid',
        eligibleAfterDays: int.tryParse(_eligibleAfterController.text.trim()) ?? 0,
        totalLeaves: totalDays,
        carryForwardDays: int.tryParse(_carryForwardController.text.trim()) ?? 0,
        requiresMedicalDocument: _medicalDocument == 'Yes',
        requiresAdvanceNotice: _advanceNotice == 'Yes',
        noticeRules: noticeRules,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    return Scaffold(
      appBar: CustomAppBar(title: widget.leaveType == null ? localizations.addLeaveType : localizations.editLeaveType),
      body: SafeArea(
        child: Scrollbar(
          child: CustomScrollView(
            slivers: [
              SliverPadding(
                padding: const EdgeInsets.all(Spacing.large),
                sliver: SliverToBoxAdapter(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // ── Basic Information Card ──────────────────────
                      _SectionCard(
                        icon: Icons.info_outline,
                        title: localizations.basicInformation,
                        child: LayoutBuilder(
                          builder: (context, constraints) {
                            final isWide = constraints.maxWidth >= 820;
                            return _ResponsiveFields(
                              isWide: isWide,
                              children: [
                                InputFieldDecoration(
                                  labelText: localizations.leaveName,
                                  isRequired: true,
                                  child: CommonTextField(
                                    controller: _nameController,
                                    focusNode: _nameFocusNode,
                                    textInputAction: TextInputAction.next,
                                    hintText: localizations.pleaseEnterSickLeave,
                                    textCapitalization: TextCapitalization.words,
                                    inputFormatters: [
                                      FilteringTextInputFormatter.allow(RegExp(r'[a-zA-Z\s]')),
                                    ],
                                    errorText: _submitted && _nameController.text.trim().isEmpty
                                        ? localizations.required
                                        : null,
                                  ),
                                ),
                                InputFieldDecoration(
                                  labelText: localizations.leaveCodeLettersOnly,
                                  child: CommonTextField(
                                    controller: _codeController,
                                    focusNode: _codeFocusNode,
                                    textInputAction: TextInputAction.next,
                                    hintText: localizations.pleaseEnterLeaveCode,
                                    inputFormatters: [
                                      FilteringTextInputFormatter.allow(RegExp('[a-zA-Z]')),
                                      LengthLimitingTextInputFormatter(6),
                                    ],
                                  ),
                                ),
                                InputFieldDecoration(
                                  labelText: localizations.paidUnpaid,
                                  child: CustomDropDown<String>(
                                    items: const ['Paid', 'Unpaid'],
                                    value: _paidType,
                                    itemModel: (value) => switch (value) {
                                      'Paid' => localizations.paidLabel,
                                      'Unpaid' => localizations.unpaidLabel,
                                      _ => value ?? '',
                                    },
                                    hintText: localizations.selectType,
                                    onChanged: (value) => setState(() => _paidType = value ?? 'Paid'),
                                  ),
                                ),
                                // InputFieldDecoration(
                                //   labelText: localizations.status,
                                //   child: CustomDropDown<String>(
                                //     items: const ['Active', 'Inactive'],
                                //     value: _status,
                                //     itemModel: (value) => switch (value) {
                                //       'Active' => localizations.active,
                                //       'Inactive' => localizations.inactive,
                                //       _ => value ?? '',
                                //     },
                                //     hintText: localizations.selectOption,
                                //     onChanged: (value) => setState(() => _status = value ?? 'Active'),
                                //   ),
                                // ),
                              ],
                            );
                          },
                        ),
                      ),

                      const Gap(Spacing.large),

                      // ── Accrual & Allowances Card ──────────────────────
                      _SectionCard(
                        icon: Icons.account_balance_wallet_outlined,
                        title: localizations.accrualAllowances,
                        child: LayoutBuilder(
                          builder: (context, constraints) {
                            final isWide = constraints.maxWidth >= 820;
                            return _ResponsiveFields(
                              isWide: isWide,
                              children: [
                                InputFieldDecoration(
                                  labelText: localizations.numberOfDaysPerYear,
                                  isRequired: true,
                                  child: _NumberField(
                                    controller: _daysController,
                                    focusNode: _daysFocusNode,
                                    textInputAction: TextInputAction.next,
                                    hintText: localizations.eg12,
                                    errorText: _submitted && ((int.tryParse(_daysController.text.trim()) ?? 0) <= 0)
                                        ? localizations.enterValidDays
                                        : null,
                                  ),
                                ),
                                InputFieldDecoration(
                                  labelText: localizations.eligibleAfterDays,
                                  child: _NumberField(
                                    controller: _eligibleAfterController,
                                    focusNode: _eligibleAfterFocusNode,
                                    textInputAction: TextInputAction.next,
                                    hintText: localizations.eg90,
                                  ),
                                ),
                                InputFieldDecoration(
                                  labelText: localizations.carryForwardDays,
                                  child: _NumberField(
                                    controller: _carryForwardController,
                                    focusNode: _carryForwardFocusNode,
                                    textInputAction: TextInputAction.next,
                                    hintText: localizations.eg5,
                                  ),
                                ),
                              ],
                            );
                          },
                        ),
                      ),

                      const Gap(Spacing.large),

                      // ── Rules & Requirements Card ──────────────────────
                      _SectionCard(
                        icon: Icons.rule_outlined,
                        title: localizations.rulesRequirements,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            LayoutBuilder(
                              builder: (context, constraints) {
                                final isWide = constraints.maxWidth >= 820;
                                return _ResponsiveFields(
                                  isWide: isWide,
                                  children: [
                                    InputFieldDecoration(
                                      labelText: localizations.medicalDocumentRequired,
                                      child: CustomDropDown<String>(
                                        items: const ['No', 'Yes'],
                                        value: _medicalDocument,
                                        itemModel: (value) => switch (value) {
                                          'Yes' => localizations.yesLabel,
                                          'No' => localizations.noLabel,
                                          _ => value ?? '',
                                        },
                                        hintText: localizations.selectOption,
                                        onChanged: (value) => setState(() => _medicalDocument = value ?? 'No'),
                                      ),
                                    ),
                                    InputFieldDecoration(
                                      labelText: localizations.advanceNoticeRequired,
                                      child: CustomDropDown<String>(
                                        items: const ['No', 'Yes'],
                                        value: _advanceNotice,
                                        itemModel: (value) => switch (value) {
                                          'Yes' => localizations.yesLabel,
                                          'No' => localizations.noLabel,
                                          _ => value ?? '',
                                        },
                                        hintText: localizations.selectOption,
                                        onChanged: (value) => setState(() => _advanceNotice = value ?? 'No'),
                                      ),
                                    ),
                                  ],
                                );
                              },
                            ),
                            if (_advanceNotice == 'Yes') ...[
                              const Gap(Spacing.large),
                              Container(
                                width: double.infinity,
                                padding: const EdgeInsets.all(Spacing.large),
                                decoration: BoxDecoration(
                                  color: context.colorScheme.primary.applyOpacity(0.02),
                                  border: Border.all(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.12)),
                                  borderRadius: ShapeBorderRadius.medium,
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        Icon(
                                          Icons.assignment_turned_in_outlined,
                                          size: 18,
                                          color: context.colorScheme.onPrimaryContainer,
                                        ),
                                        const Gap(Spacing.small),
                                        Text(
                                          localizations.noticeRules,
                                          style: context.textTheme.titleSmall?.copyWith(
                                            fontWeight: FontWeight.w800,
                                            fontSize: 14.00,
                                            color: context.colorScheme.onPrimaryContainer,
                                          ),
                                        ),
                                      ],
                                    ),
                                    const Gap(Spacing.large),
                                    for (int i = 0; i < _leaveDaysControllers.length; i++) ...[
                                      if (i > 0) const Gap(Spacing.large),
                                      Container(
                                        padding: const EdgeInsets.all(Spacing.normal),
                                        decoration: BoxDecoration(
                                          color: context.colorScheme.surface,
                                          borderRadius: ShapeBorderRadius.medium,
                                          border: Border.all(
                                            color: context.colorScheme.onPrimaryContainer.applyOpacity(0.08),
                                          ),
                                          boxShadow: [
                                            BoxShadow(
                                              color: context.colorScheme.shadow.applyOpacity(0.02),
                                              blurRadius: 8,
                                              offset: const Offset(0, 2),
                                            ),
                                          ],
                                        ),
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            // Rule Card Header
                                            Row(
                                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                              children: [
                                                Container(
                                                  padding: const EdgeInsets.symmetric(
                                                    horizontal: Spacing.small,
                                                    vertical: 4,
                                                  ),
                                                  decoration: BoxDecoration(
                                                    color: context.colorScheme.primary.applyOpacity(0.08),
                                                    borderRadius: BorderRadius.circular(6),
                                                  ),
                                                  child: Text(
                                                    localizations.noticeRuleCardTitle(i + 1),
                                                    style: context.textTheme.labelSmall?.copyWith(
                                                      fontWeight: FontWeight.w700,
                                                      color: context.colorScheme.onPrimaryContainer,
                                                    ),
                                                  ),
                                                ),
                                                if (_leaveDaysControllers.length > 1)
                                                  InkWell(
                                                    onTap: () {
                                                      setState(() {
                                                        _leaveDaysControllers[i].dispose();
                                                        _applyBeforeControllers[i].dispose();
                                                        _leaveDaysFocusNodes[i].dispose();
                                                        _applyBeforeFocusNodes[i].dispose();
                                                        _leaveDaysControllers.removeAt(i);
                                                        _applyBeforeControllers.removeAt(i);
                                                        _leaveDaysFocusNodes.removeAt(i);
                                                        _applyBeforeFocusNodes.removeAt(i);
                                                      });
                                                    },
                                                    borderRadius: ShapeBorderRadius.small,
                                                    child: Padding(
                                                      padding: const EdgeInsets.all(Spacing.xSmall),
                                                      child: Icon(
                                                        Icons.delete_outline,
                                                        size: 20,
                                                        color: context.colorScheme.error,
                                                      ),
                                                    ),
                                                  ),
                                              ],
                                            ),
                                            const Gap(Spacing.normal),
                                            // Rule Card Inputs
                                            Row(
                                              crossAxisAlignment: CrossAxisAlignment.start,
                                              children: [
                                                Expanded(
                                                  child: InputFieldDecoration(
                                                    labelText: localizations.leaveDurationDays,
                                                    child: _NumberField(
                                                      controller: _leaveDaysControllers[i],
                                                      focusNode: _leaveDaysFocusNodes[i],
                                                      textInputAction: TextInputAction.next,
                                                      hintText: localizations.days,
                                                      onChanged: (_) => setState(() {}),
                                                    ),
                                                  ),
                                                ),
                                                const Gap(Spacing.normal),
                                                Expanded(
                                                  child: InputFieldDecoration(
                                                    labelText: localizations.applyBeforeDays,
                                                    child: _NumberField(
                                                      controller: _applyBeforeControllers[i],
                                                      focusNode: _applyBeforeFocusNodes[i],
                                                      textInputAction: i == _leaveDaysControllers.length - 1
                                                          ? TextInputAction.done
                                                          : TextInputAction.next,
                                                      hintText: localizations.days,
                                                      onChanged: (_) => setState(() {}),
                                                    ),
                                                  ),
                                                ),
                                              ],
                                            ),
                                            const Gap(Spacing.normal),
                                            // Rule Card Preview
                                            Builder(
                                              builder: (context) {
                                                final leaveDays = _leaveDaysControllers[i].text.trim();
                                                final noticeDays = _applyBeforeControllers[i].text.trim();
                                                final isValid = leaveDays.isNotEmpty && noticeDays.isNotEmpty;
                                                return Container(
                                                  width: double.infinity,
                                                  padding: const EdgeInsets.symmetric(
                                                    horizontal: Spacing.normal,
                                                    vertical: Spacing.small,
                                                  ),
                                                  decoration: BoxDecoration(
                                                    color: isValid
                                                        ? context.colorScheme.primary.applyOpacity(0.04)
                                                        : context.colorScheme.onSurface.applyOpacity(0.02),
                                                    borderRadius: ShapeBorderRadius.small,
                                                    border: Border.all(
                                                      color: isValid
                                                          ? context.colorScheme.primary.applyOpacity(0.1)
                                                          : context.colorScheme.onSurface.applyOpacity(0.05),
                                                    ),
                                                  ),
                                                  child: Row(
                                                    children: [
                                                      Icon(
                                                        isValid
                                                            ? Icons.schedule_outlined
                                                            : Icons.info_outline,
                                                        size: 16,
                                                        color: context.colorScheme.onPrimaryContainer,
                                                      ),
                                                      const Gap(Spacing.small),
                                                      Expanded(
                                                        child: Text(
                                                          isValid
                                                              ? localizations.noticeRulePreviewText(leaveDays, noticeDays)
                                                              : localizations.enterNoticeRulePrompt,
                                                          style: context.textTheme.bodySmall?.copyWith(
                                                            color: isValid
                                                                ? context.colorScheme.onSurface
                                                                : context.colorScheme.onSurface.applyOpacity(0.5),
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
                                    ],
                                    const Gap(Spacing.large),
                                    SizedBox(
                                      width: double.infinity,
                                      child: OutlinedButton.icon(
                                        style: OutlinedButton.styleFrom(
                                          foregroundColor: context.colorScheme.primary,
                                          side: BorderSide(
                                            color: context.colorScheme.onPrimaryContainer,
                                            width: 1.2,
                                          ),
                                          padding: const EdgeInsets.symmetric(
                                            horizontal: Spacing.large,
                                            vertical: Spacing.normal,
                                          ),
                                          shape: const RoundedRectangleBorder(
                                            borderRadius: ShapeBorderRadius.medium,
                                          ),
                                        ),
                                        onPressed: () {
                                          setState(() {
                                            _leaveDaysControllers.add(TextEditingController());
                                            _applyBeforeControllers.add(TextEditingController());
                                            _leaveDaysFocusNodes.add(FocusNode());
                                            _applyBeforeFocusNodes.add(FocusNode());
                                          });
                                        },
                                        icon:  Icon(Icons.add_circle_outline, size: 20,color: context.colorScheme.onPrimaryContainer,),
                                        label: Text(
                                          localizations.addRule,
                                          style: context.textTheme.labelLarge?.copyWith(
                                            fontWeight: FontWeight.w700,
                                            color: context.colorScheme.onPrimaryContainer,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),

                      const Gap(Spacing.xxLarge),

                      // ── Action buttons ────────────────────────────
                      SizedBox(
                        width: double.infinity,
                        child: ElevatedButton(
                          style: ElevatedButtonPrimaryStyle(context),
                          onPressed: _submit,
                          child: Text(widget.leaveType == null ? localizations.addType : localizations.saveType),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ResponsiveFields extends StatelessWidget {
  const _ResponsiveFields({required this.children, required this.isWide});

  final List<Widget> children;
  final bool isWide;

  @override
  Widget build(BuildContext context) {
    if (!isWide) {
      return Column(
        children: [
          for (final child in children) ...[child, if (child != children.last) const Gap(Spacing.large)],
        ],
      );
    }

    return Wrap(
      spacing: Spacing.large,
      runSpacing: Spacing.large,
      children: children
          .map(
            (child) =>
                SizedBox(width: (MediaQuery.sizeOf(context).width - 360).clamp(280, 520).toDouble(), child: child),
          )
          .toList(),
    );
  }
}

class _NumberField extends StatelessWidget {
  const _NumberField({
    required this.controller,
    required this.hintText,
    this.errorText,
    this.textInputAction,
    this.focusNode,
    this.onChanged,
  });

  final TextEditingController controller;
  final String hintText;
  final String? errorText;
  final TextInputAction? textInputAction;
  final FocusNode? focusNode;
  final ValueChanged<String>? onChanged;

  @override
  Widget build(BuildContext context) {
    return CommonTextField(
      controller: controller,
      hintText: hintText,
      errorText: errorText,
      focusNode: focusNode,
      textInputAction: textInputAction,
      onChanged: onChanged,
      keyboardType: TextInputType.number,
      inputFormatters: [FilteringTextInputFormatter.digitsOnly],
    );
  }
}

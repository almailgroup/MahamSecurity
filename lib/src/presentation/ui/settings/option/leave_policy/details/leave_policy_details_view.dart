import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_policy/add_leave_policy/add_leave_policy_view.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_policy/details/logic/leave_policy_details_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_policy/details/logic/leave_policy_details_state.dart';
import 'package:security_saas/src/utils/enum.dart';

import '../../../../../logic/user_profile.dart';

class LeavePolicyDetailsView extends StatefulWidget {
  const LeavePolicyDetailsView({super.key, required this.policy});

  final CustomLeavePolicy policy;

  @override
  State<LeavePolicyDetailsView> createState() => _LeavePolicyDetailsViewState();
}

class _LeavePolicyDetailsViewState extends State<LeavePolicyDetailsView> {
  late final TextEditingController _searchController;
  String _searchQuery = '';
  String _statusFilter = 'All';
  String _paidFilter = 'All';

  @override
  void initState() {
    super.initState();
    _searchController = TextEditingController();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<LeavePolicyDetailsCubit>().loadLeaveTypes();
    });
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  List<LeaveTypeConfig> _getFilteredLeaveTypes(List<LeaveTypeConfig> loadedTypes) {
    final query = _searchQuery.trim().toLowerCase();
    return loadedTypes.where((leaveType) {
      final matchesSearch =
          query.isEmpty || leaveType.name.toLowerCase().contains(query) || leaveType.code.toLowerCase().contains(query);
      final matchesStatus =
          _statusFilter == 'All' || (_statusFilter == 'Active' ? leaveType.isActive : !leaveType.isActive);
      final matchesPaid = _paidFilter == 'All' || (_paidFilter == 'Paid' ? leaveType.isPaid : !leaveType.isPaid);
      return matchesSearch && matchesStatus && matchesPaid;
    }).toList();
  }

  Future<void> _openFilterDialog() async {
    final result = await showModalBottomSheet<({String status, String paid})>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.transparent,
      builder: (context) => _LeaveTypeFilterDialog(status: _statusFilter, paid: _paidFilter),
    );
    if (result == null || !mounted) return;
    setState(() {
      _statusFilter = result.status;
      _paidFilter = result.paid;
    });
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final canAdd = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.leavePolicyUpsert.key);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.leavePolicyList.key);

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: localizations.leavePolicyDetails),
        body: const AccessDeniedView(),
      );
    }

    return Scaffold(
      appBar: CustomAppBar(title: localizations.leavePolicyDetails),
      body: BlocListener<LeavePolicyDetailsCubit, LeavePolicyDetailsState>(
        listenWhen: (previous, current) => previous.updateStatus != current.updateStatus,
        listener: (context, state) {
          if (state.updateStatus case ProgressStatusSuccess<bool>()) {
            showSuccessMessage(context: context, content: localizations.leaveTypeStatusUpdated);
          } else if (state.updateStatus case ProgressStatusFailed<Object>(:final error)) {
            if (error is String) {
              showErrorMessage(context: context, content: error);
            }
          }
        },
        child: SafeArea(
          top: false,
          child: RefreshIndicator(
            onRefresh: () async {
              await context.read<LeavePolicyDetailsCubit>().loadLeaveTypes();
            },
            child: Scrollbar(
              child: CustomScrollView(
                physics: const AlwaysScrollableScrollPhysics(),
                slivers: [
                  SliverPadding(
                    padding: const EdgeInsets.all(Spacing.large),
                    sliver: SliverToBoxAdapter(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Gap(Spacing.large),

                          // ── Policy Details Card ──────────────────────────────
                          _SectionCard(
                            icon: Icons.description_outlined,
                            title: localizations.policyDetails,
                            child: BlocBuilder<LeavePolicyDetailsCubit, LeavePolicyDetailsState>(
                              builder: (context, state) {
                                return _ResponsiveGrid(
                                  children: [
                                    _InfoTile(
                                      icon: Icons.description_outlined,
                                      label: localizations.policyName,
                                      value: widget.policy.policyName,
                                    ),
                                    _InfoTile(
                                      icon: Icons.groups_outlined,
                                      label: localizations.appliesTo,
                                      value: switch (widget.policy.applicableFor) {
                                        2 => localizations.site,
                                        3 => localizations.both,
                                        _ => localizations.employee,
                                      },
                                    ),
                                    _InfoTile(
                                      icon: Icons.calendar_month_outlined,
                                      label: localizations.leaveYearType,
                                      value: switch (widget.policy.leaveYearType) {
                                        'Calendar year' => localizations.calendarYear,
                                        'Financial year' => localizations.financialYear,
                                        'Anniversary' => localizations.anniversaryYear,
                                        _ => widget.policy.leaveYearType,
                                      },
                                    ),
                                    if (widget.policy.startDate != null)
                                      _InfoTile(
                                        icon: Icons.today_outlined,
                                        label: localizations.startDate,
                                        value: widget.policy.startDate!,
                                      ),
                                    _InfoTile(
                                      icon: Icons.event_note_outlined,
                                      label: localizations.totalLeaveTypes,
                                      value: state.isLoading ? '...' : state.leaveTypes.length.toString(),
                                    ),
                                    _InfoTile(
                                      icon: Icons.today_outlined,
                                      label: localizations.totalLeave,
                                      value: widget.policy.totalLeaves.toString(),
                                    ),
                                  ],
                                );
                              },
                            ),
                          ),
                          const Gap(Spacing.large),

                          // ── Leave Types Card ──────────────────────────────
                          BlocBuilder<LeavePolicyDetailsCubit, LeavePolicyDetailsState>(
                            builder: (context, state) {
                              final leaveTypes = _getFilteredLeaveTypes(state.leaveTypes);
                              return _SectionCard(
                                icon: Icons.event_note_outlined,
                                title: '${localizations.leaveTypesInThisPolicy} (${state.leaveTypes.length})',
                                trailing: canAdd
                                    ? ElevatedButton.icon(
                                        style: ElevatedButtonPrimaryStyle(context, expanded: false),
                                        onPressed: () async {
                                          final result = await Navigator.of(context).push<LeaveTypeConfig>(
                                            MaterialPageRoute(builder: (_) => const AddLeaveTypeScreen()),
                                          );
                                          if (result == null || !context.mounted) return;
                                          context.read<LeavePolicyDetailsCubit>().addLeaveType(result);
                                        },
                                        icon: const Icon(Icons.add, size: 16),
                                        label: Text(localizations.addType),
                                      )
                                    : null,
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    ConstrainedBox(
                                      constraints: const BoxConstraints(maxWidth: 360),
                                      child: SearchTextField(
                                        controller: _searchController,
                                        onChanged: (value) => setState(() => _searchQuery = value),
                                        onTapFilter: _openFilterDialog,
                                      ),
                                    ),
                                    const Gap(Spacing.large),
                                    if (state.isLoading)
                                      const Center(child: CircularProgressIndicator())
                                    else if (leaveTypes.isEmpty)
                                      _EmptyLeaveTypeBox(colorScheme: colorScheme, textTheme: textTheme)
                                    else
                                      ...leaveTypes.map((leaveType) {
                                        final index = leaveTypes.indexOf(leaveType);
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
                                              onToggleStatus: (val) {
                                                context.read<LeavePolicyDetailsCubit>().updateLeaveTypeStatus(
                                                  leaveType.id,
                                                  val,
                                                );
                                              },
                                              onEdit: () async {
                                                final result = await Navigator.of(context).push<LeaveTypeConfig>(
                                                  MaterialPageRoute(
                                                    builder: (_) => AddLeaveTypeScreen(leaveType: leaveType),
                                                  ),
                                                );
                                                if (result == null || !context.mounted) return;
                                                context.read<LeavePolicyDetailsCubit>().updateLeaveType(
                                                  leaveType.id,
                                                  result,
                                                );
                                              },
                                            ),
                                          ),
                                        );
                                      }),
                                  ],
                                ),
                              );
                            },
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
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
                  decoration: BoxDecoration(
                    color: colorScheme.onPrimaryContainer,
                    borderRadius: BorderRadius.circular(1.5),
                  ),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: Text(
                    title,
                    style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w800, fontSize: 14.00),
                  ),
                ),
                if (trailing != null) const Gap(Spacing.small),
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

class _InfoTile extends StatelessWidget {
  const _InfoTile({required this.icon, required this.label, required this.value});

  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;

    return Container(
      width: 250,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainerHighest.applyOpacity(0.3),
        borderRadius: ShapeBorderRadius.small,
        border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.06)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 15, color: colorScheme.onPrimaryContainer),
              const Gap(8),
              Text(
                label.toUpperCase(),
                style: textTheme.labelSmall?.copyWith(
                  color: colorScheme.onPrimaryContainer,
                  fontSize: 9,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 0.3,
                ),
              ),
            ],
          ),
          const Gap(4),
          Text(
            value,
            style: textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w700, color: colorScheme.onPrimaryContainer),
          ),
        ],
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
            context.localizations.noLeaveTypesFound,
            style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface.applyOpacity(0.6)),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }
}

class _LeaveTypeSummaryCard extends StatelessWidget {
  const _LeaveTypeSummaryCard({required this.leaveType, required this.onToggleStatus, required this.onEdit});

  final LeaveTypeConfig leaveType;
  final ValueChanged<bool> onToggleStatus;
  final VoidCallback onEdit;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final canEdit = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.leavePolicyUpsert.key);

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
                    color: leaveType.isPaid ? StatusColor.of(context).warning : StatusColor.of(context).inProgress,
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
                        label: leaveType.isPaid ? context.localizations.paidLabel : context.localizations.unpaidLabel,
                        color: leaveType.isPaid ? StatusColor.of(context).warning : StatusColor.of(context).inProgress,
                      ),
                    ],
                  ),
                ),
                if (canEdit) ...[
                  const Gap(Spacing.small),
                  InkWell(
                    onTap: onEdit,
                    borderRadius: ShapeBorderRadius.small,
                    child: Container(
                      padding: const EdgeInsets.all(Spacing.small),
                      decoration: BoxDecoration(
                        color: colorScheme.onPrimaryContainer.applyOpacity(0.08),
                        borderRadius: ShapeBorderRadius.small,
                      ),
                      child: Icon(Icons.edit_outlined, size: 16, color: colorScheme.onPrimaryContainer),
                    ),
                  ),
                  const Gap(Spacing.small),
                  CustomSwitch(value: leaveType.isActive, onChanged: onToggleStatus),
                ],
              ],
            ),
          ),
          const CommonDivider(),
          // Content
          Padding(
            padding: const EdgeInsets.only(left: Spacing.normal, right: Spacing.normal, bottom: Spacing.normal),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: Spacing.xxLarge,
                  runSpacing: Spacing.normal,
                  children: [
                    _Metric(label: context.localizations.daysPerYear, value: leaveType.totalLeaves.toString()),
                    _Metric(
                      label: context.localizations.eligibleAfter,
                      value: '${leaveType.eligibleAfterDays} ${context.localizations.days}',
                    ),
                    _Metric(
                      label: context.localizations.carryForward,
                      value: '${leaveType.carryForwardDays} ${context.localizations.days}',
                    ),
                    _Metric(
                      label: context.localizations.medicalDoc,
                      value: leaveType.requiresMedicalDocument
                          ? context.localizations.yesLabel
                          : context.localizations.noLabel,
                    ),
                    _Metric(
                      label: context.localizations.advanceNotice,
                      value: leaveType.requiresAdvanceNotice
                          ? context.localizations.yesLabel
                          : context.localizations.noLabel,
                    ),
                  ],
                ),
                if (leaveType.noticeRules.isNotEmpty) ...[
                  const Gap(Spacing.normal),
                  InkWell(
                    onTap: () => _showNoticeRulesDialog(context, leaveType.name, leaveType.noticeRules),
                    borderRadius: ShapeBorderRadius.small,
                    child: Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(Spacing.small),
                      decoration: BoxDecoration(
                        color: Colors.amber.applyOpacity(0.05),
                        borderRadius: ShapeBorderRadius.small,
                        border: Border.all(color: Colors.amber.applyOpacity(0.2)),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Wrap(
                              spacing: Spacing.xSmall,
                              runSpacing: Spacing.xSmall,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                Icon(Icons.rule_outlined, size: 14, color: Colors.amber[700]),
                                Text(
                                  context.localizations.noticeRulesColon,
                                  style: textTheme.bodySmall?.copyWith(
                                    fontWeight: FontWeight.w600,
                                    color: Colors.amber[800],
                                  ),
                                ),
                                ...leaveType.noticeRules.map(
                                  (rule) => _Pill(
                                    label: context.localizations.leaveNoticeRuleValue(
                                      rule.leaveDays,
                                      rule.applyBeforeDays,
                                    ),
                                    color: Colors.amber[700],
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Icon(Icons.chevron_right, size: 16, color: Colors.amber[700]),
                        ],
                      ),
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
            style: context.textTheme.labelSmall?.copyWith(
              color: context.colorScheme.onPrimaryContainer.applyOpacity(0.5),
            ),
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

class _LeaveTypeFilterDialog extends StatefulWidget {
  const _LeaveTypeFilterDialog({required this.status, required this.paid});

  final String status;
  final String paid;

  @override
  State<_LeaveTypeFilterDialog> createState() => _LeaveTypeFilterDialogState();
}

class _LeaveTypeFilterDialogState extends State<_LeaveTypeFilterDialog> {
  late String _status;
  late String _paid;

  @override
  void initState() {
    super.initState();
    _status = widget.status;
    _paid = widget.paid;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;

    // Status items display list
    final statusList = ['All', 'Active', 'Inactive']
        .map(
          (item) => switch (item) {
            'All' => l10n.all,
            'Active' => l10n.active,
            'Inactive' => l10n.inactive,
            _ => item,
          },
        )
        .toList();

    // Paid/Unpaid items display list
    final paidList = ['All', 'Paid', 'Unpaid']
        .map(
          (item) => switch (item) {
            'All' => l10n.all,
            'Paid' => l10n.paidLabel,
            'Unpaid' => l10n.unpaidLabel,
            _ => item,
          },
        )
        .toList();

    String getStatusValue(String? displayValue) {
      if (displayValue == l10n.all) return 'All';
      if (displayValue == l10n.active) return 'Active';
      if (displayValue == l10n.inactive) return 'Inactive';
      return 'All';
    }

    String getPaidValue(String? displayValue) {
      if (displayValue == l10n.all) return 'All';
      if (displayValue == l10n.paidLabel) return 'Paid';
      if (displayValue == l10n.unpaidLabel) return 'Unpaid';
      return 'All';
    }

    final selectedStatusDisplay = switch (_status) {
      'All' => l10n.all,
      'Active' => l10n.active,
      'Inactive' => l10n.inactive,
      _ => l10n.all,
    };

    final selectedPaidDisplay = switch (_paid) {
      'All' => l10n.all,
      'Paid' => l10n.paidLabel,
      'Unpaid' => l10n.unpaidLabel,
      _ => l10n.all,
    };

    return CommonFilterBottomSheet(
      title: l10n.filter,
      subtitle: l10n.leaveTypes,
      onClear: () => context.pop((status: 'All', paid: 'All')),
      onApply: () => context.pop((status: _status, paid: _paid)),
      child: Column(
        spacing: Spacing.medium,
        mainAxisSize: MainAxisSize.min,
        children: [
          InputFieldDecoration(
            labelText: l10n.status,
            child: CustomDropDown(
              dropDownPadding: false,
              items: statusList,
              value: selectedStatusDisplay,
              onChanged: (value) => setState(() => _status = getStatusValue(value)),
              hintText: l10n.status,
            ),
          ),
          InputFieldDecoration(
            labelText: l10n.paidUnpaid,
            child: CustomDropDown(
              dropDownPadding: false,
              items: paidList,
              value: selectedPaidDisplay,
              onChanged: (value) => setState(() => _paid = getPaidValue(value)),
              hintText: l10n.paidUnpaid,
            ),
          ),
        ],
      ),
    );
  }
}

void _showNoticeRulesDialog(BuildContext context, String leaveName, List<NoticeRuleConfig> rules) {
  final colorScheme = context.colorScheme;
  final textTheme = context.textTheme;
  final localizations = context.localizations;

  showDialog<void>(
    context: context,
    builder: (context) {
      return AlertDialog(
        backgroundColor: colorScheme.surfaceContainerHighest,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: ShapeBorderRadius.medium,
          side: BorderSide(color: colorScheme.onPrimaryContainer),
        ),
        titlePadding: EdgeInsets.zero,
        contentPadding: const EdgeInsets.all(Spacing.large),
        title: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.normal),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      localizations.viewNoticeRulesFor(leaveName),
                      style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700, color: colorScheme.onSurface),
                    ),
                  ),
                  const Gap(Spacing.small),
                  IconButton(
                    style: IconButton.styleFrom(
                      backgroundColor: colorScheme.surfaceContainerHigh,
                      padding: EdgeInsets.zero,
                      minimumSize: const Size(28, 28),
                    ),
                    icon: Icon(Icons.close, size: 16, color: colorScheme.onSurface),
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                ],
              ),
            ),
            Divider(height: 1, thickness: 1, color: colorScheme.outline.applyOpacity(0.15)),
          ],
        ),
        content: Container(
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(
            border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.3)),
            borderRadius: ShapeBorderRadius.small,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              // Header
              Container(
                decoration: BoxDecoration(
                  color: colorScheme.surfaceContainerHigh,
                  borderRadius: const BorderRadius.vertical(top: Radius.circular(Spacing.small)),
                ),
                padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.normal),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        localizations.leaveDays,
                        textAlign: TextAlign.center,
                        style: textTheme.labelLarge?.copyWith(
                          fontWeight: FontWeight.w600,
                          color: colorScheme.onSurfaceVariant,
                        ),
                      ),
                    ),
                    Expanded(
                      child: Text(
                        localizations.applyBeforeDays,
                        textAlign: TextAlign.center,
                        style: textTheme.labelLarge?.copyWith(
                          fontWeight: FontWeight.w600,
                          color: colorScheme.onSurfaceVariant,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Divider(height: 1, thickness: 1, color: colorScheme.onPrimaryContainer.applyOpacity(0.3)),
              // Rows
              ...rules.map((rule) {
                final isLast = rules.indexOf(rule) == rules.length - 1;
                return Column(
                  children: [
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.normal),
                      child: Row(
                        children: [
                          Expanded(
                            child: Text(
                              rule.leaveDays.toString(),
                              textAlign: TextAlign.center,
                              style: textTheme.bodyMedium?.copyWith(
                                fontWeight: FontWeight.w500,
                                color: colorScheme.onSurface,
                              ),
                            ),
                          ),
                          Expanded(
                            child: Text(
                              rule.applyBeforeDays.toString(),
                              textAlign: TextAlign.center,
                              style: textTheme.bodyMedium?.copyWith(
                                fontWeight: FontWeight.w500,
                                color: colorScheme.onSurface,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (!isLast)
                      Divider(height: 1, thickness: 1, color: colorScheme.onPrimaryContainer.applyOpacity(0.3)),
                  ],
                );
              }),
            ],
          ),
        ),
      );
    },
  );
}

class _ResponsiveGrid extends StatelessWidget {
  const _ResponsiveGrid({required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final isWide = constraints.maxWidth >= 540;
        if (!isWide) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final child in children) ...[child, if (child != children.last) const Gap(Spacing.normal)],
            ],
          );
        }

        // Render 2 columns
        final cols = <Widget>[];
        for (int i = 0; i < children.length; i += 2) {
          final first = children[i];
          final second = i + 1 < children.length ? children[i + 1] : const SizedBox.shrink();
          cols.add(
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(child: first),
                const Gap(Spacing.large),
                Expanded(child: second),
              ],
            ),
          );
          if (i + 2 < children.length) {
            cols.add(const Gap(Spacing.normal));
          }
        }
        return Column(children: cols);
      },
    );
  }
}

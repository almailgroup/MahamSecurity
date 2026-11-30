import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';

// ─────────────────────────────────────────────────────────────────────────────
// Public API – Opens Employee Task Filter as Bottom Sheet
// ─────────────────────────────────────────────────────────────────────────────
Future<Map<String, dynamic>?> showFilterTaskDialog({
  required BuildContext context,
  required List<GuardResponseData> guardList,
  required String? selectType,
  required GuardResponseData? selectGuard,
  required TextEditingController fromDateController,
  required TextEditingController toDateController,
  required DateTime joinDate,
  required bool isGuard,
  VoidCallback? onClearFilter,
  String? selectUserType,
  String? selectActiveStatus,
  String? selectTasksStatus,
  String? selectApprovalStatus,
  List<SiteData> siteList = const [],
  SiteData? selectSite,
  bool showUserRoleFilter = false,
  bool showSelectEmployeeFilter = false,
  bool showActiveStatusFilter = false,
  bool showTasksStatusFilter = false,
  bool showApprovalStatusFilter = false,
  bool showSiteFilter = false,
}) {
  return showModalBottomSheet<Map<String, dynamic>>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (ctx) => FilterTaskDialog(
      guardList: guardList,
      selectType: selectType,
      selectGuard: selectGuard,
      fromDateController: fromDateController,
      toDateController: toDateController,
      joinDate: joinDate,
      isGuard: isGuard,
      onClearFilter: onClearFilter,
      selectUserType: selectUserType,
      selectActiveStatus: selectActiveStatus,
      selectTasksStatus: selectTasksStatus,
      selectApprovalStatus: selectApprovalStatus,
      siteList: siteList,
      selectSite: selectSite,
      showUserRoleFilter: showUserRoleFilter,
      showSelectEmployeeFilter: showSelectEmployeeFilter,
      showActiveStatusFilter: showActiveStatusFilter,
      showTasksStatusFilter: showTasksStatusFilter,
      showApprovalStatusFilter: showApprovalStatusFilter,
      showSiteFilter: showSiteFilter,
    ),
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// FilterTaskDialog – Employee Filter using CommonFilterBottomSheet
// ─────────────────────────────────────────────────────────────────────────────
class FilterTaskDialog extends StatefulWidget {
  const FilterTaskDialog({
    super.key,
    required this.guardList,
    required this.selectType,
    required this.selectGuard,
    required this.fromDateController,
    required this.toDateController,
    required this.joinDate,
    required this.isGuard,
    this.onClearFilter,
    this.selectUserType,
    this.selectActiveStatus,
    this.selectTasksStatus,
    this.selectApprovalStatus,
    required this.siteList,
    this.selectSite,
    this.showUserRoleFilter = false,
    this.showSelectEmployeeFilter = false,
    this.showActiveStatusFilter = false,
    this.showTasksStatusFilter = false,
    this.showApprovalStatusFilter = false,
    this.showSiteFilter = false,
  });

  final List<GuardResponseData> guardList;
  final String? selectType;
  final GuardResponseData? selectGuard;
  final TextEditingController fromDateController;
  final TextEditingController toDateController;
  final DateTime joinDate;
  final bool isGuard;
  final VoidCallback? onClearFilter;
  final String? selectUserType;
  final String? selectActiveStatus;
  final String? selectTasksStatus;
  final String? selectApprovalStatus;
  final List<SiteData> siteList;
  final SiteData? selectSite;
  final bool showUserRoleFilter;
  final bool showSelectEmployeeFilter;
  final bool showActiveStatusFilter;
  final bool showTasksStatusFilter;
  final bool showApprovalStatusFilter;
  final bool showSiteFilter;

  @override
  State<FilterTaskDialog> createState() => _FilterTaskDialogState();
}

class _FilterTaskDialogState extends State<FilterTaskDialog> {
  late final ValueNotifier<String?> _typeNotifier;
  late final ValueNotifier<String?> _userTypeNotifier;
  late final ValueNotifier<SiteData?> _siteNotifier;
  late final ValueNotifier<GuardResponseData?> _guardNotifier;
  late final ValueNotifier<String?> _activeStatusNotifier;
  late final ValueNotifier<String?> _tasksStatusNotifier;
  late final ValueNotifier<String?> _approvalStatusNotifier;
  late final ValueNotifier<List<GuardResponseData>> _filteredGuardsNotifier;

  late final CommonRepository _commonRepo;
  late final String _timezone;
  late DateTime _now;

  @override
  void initState() {
    super.initState();
    _commonRepo = RepositoryProvider.of<CommonRepository>(context);
    _timezone = _commonRepo.getCompanyTimeZone();
    _now = getTimezoneCurrentDate(_timezone);

    _typeNotifier = ValueNotifier(widget.selectType);
    _userTypeNotifier = ValueNotifier(widget.selectUserType);
    _siteNotifier = ValueNotifier(widget.selectSite);
    _guardNotifier = ValueNotifier(widget.selectGuard);
    _activeStatusNotifier = ValueNotifier(widget.selectActiveStatus);
    _tasksStatusNotifier = ValueNotifier(widget.selectTasksStatus);
    _approvalStatusNotifier = ValueNotifier(widget.selectApprovalStatus);
    _filteredGuardsNotifier = ValueNotifier(_guardsForSite(widget.selectSite));
  }

  @override
  void dispose() {
    _typeNotifier.dispose();
    _userTypeNotifier.dispose();
    _siteNotifier.dispose();
    _guardNotifier.dispose();
    _activeStatusNotifier.dispose();
    _tasksStatusNotifier.dispose();
    _approvalStatusNotifier.dispose();
    _filteredGuardsNotifier.dispose();
    super.dispose();
  }

  List<GuardResponseData> _guardsForSite(SiteData? site) {
    if (site == null) return widget.guardList;
    return widget.guardList.where((g) => g.effectiveSiteId == site.id).toList();
  }

  void _onSiteSelected(SiteData? site) {
    _siteNotifier.value = site;
    _filteredGuardsNotifier.value = _guardsForSite(site);
    if (site != null) {
      final g = _guardNotifier.value;
      if (g != null && g.effectiveSiteId != site.id) _guardNotifier.value = null;
    }
  }

  void _onGuardSelected(GuardResponseData? guard) {
    _guardNotifier.value = guard;
    if (guard != null && widget.showSiteFilter) {
      final match = widget.siteList.firstWhereOrNull((s) => s.id == guard.effectiveSiteId);
      if (match != null && match != _siteNotifier.value) {
        _siteNotifier.value = match;
        _filteredGuardsNotifier.value = _guardsForSite(match);
      }
    }
  }

  void _apply() {
    final l10n = context.localizations;
    String? userTypeValue;
    if (_userTypeNotifier.value == l10n.employee) userTypeValue = '${UserType.guard.value}';
    if (_userTypeNotifier.value == l10n.site) userTypeValue = '${UserType.siteSupervisor.value}';

    int? activeStatusValue;
    if (_activeStatusNotifier.value == l10n.active) activeStatusValue = ActiveStatus.active.value;
    if (_activeStatusNotifier.value == l10n.inactive) activeStatusValue = ActiveStatus.inactive.value;

    int? tasksStatusValue;
    if (_tasksStatusNotifier.value != null && _tasksStatusNotifier.value != l10n.all) {
      tasksStatusValue = TasksStatus.values
          .firstWhereOrNull((e) => e.getLocalizedValue() == _tasksStatusNotifier.value)
          ?.value;
    }

    int? approvalStatusValue;
    if (_approvalStatusNotifier.value == l10n.pending) {
      approvalStatusValue = TaskApprovalStatus.pending.value;
    }

    context.pop({
      'selectType': _typeNotifier.value,
      'selectGuard': _guardNotifier.value,
      'fromDate': CommonDateFilterField.toApiDate(widget.fromDateController.text),
      'toDate': CommonDateFilterField.toApiDate(widget.toDateController.text),
      'userType': userTypeValue,
      'selectStatus': activeStatusValue,
      'tasksStatus': tasksStatusValue,
      'pendingApproval': approvalStatusValue,
      'selectSite': _siteNotifier.value?.id,
    });
  }

  void _clear() {
    widget.onClearFilter?.call();
    context.pop();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;

    final typeList = TaskType.values.map((e) => e.getLocalizedValue().toLowerCase().capitalize).toList();
    final userTypeItems = [l10n.all, l10n.employee, l10n.site];
    final activeStatusItems = [l10n.all, l10n.active, l10n.inactive];
    final tasksStatusItems = [l10n.all, l10n.pending, l10n.inprogress, l10n.complete, l10n.cancel, l10n.rescheduled];
    final approvalStatusItems = [l10n.all, l10n.pending];

    return CommonFilterBottomSheet(
      title: l10n.filter,
      subtitle: '${l10n.employee} ${l10n.tasks}',
      onApply: _apply,
      onClear: widget.onClearFilter != null ? _clear : null,
      child: Column(
        spacing: Spacing.medium,
        mainAxisSize: MainAxisSize.min,
        children: [
          InputFieldDecoration(
            labelText: l10n.taskType,
            child: ValueListenableBuilder<String?>(
              valueListenable: _typeNotifier,
              builder: (_, type, _) => CustomDropDown<String?>(
                dropDownPadding: false,
                items: typeList,
                value: type,
                noDataText: l10n.noSiteAvailable,
                onChanged: (v) => _typeNotifier.value = v,
                hintText: l10n.selectType,
              ),
            ),
          ),
          if (widget.showUserRoleFilter)
            InputFieldDecoration(
              labelText: l10n.userRole,
              child: ValueListenableBuilder<String?>(
                valueListenable: _userTypeNotifier,
                builder: (_, userType, _) => CustomDropDown<String?>(
                  dropDownPadding: false,
                  items: userTypeItems,
                  value: userType,
                  noDataText: l10n.noSiteAvailable,
                  onChanged: (v) => _userTypeNotifier.value = (v == l10n.all) ? null : v,
                  hintText: l10n.selectType,
                ),
              ),
            ),
          if (widget.showSiteFilter)
            InputFieldDecoration(
              labelText: l10n.selectSite,
              child: ValueListenableBuilder<SiteData?>(
                valueListenable: _siteNotifier,
                builder: (_, site, _) => CustomDropDown<SiteData?>(
                  dropDownPadding: false,
                  enableSearch: true,
                  items: [null, ...widget.siteList],
                  value: site,
                  noDataText: l10n.noSiteAvailable,
                  itemModel: (s) => s?.nameWithEmail ?? l10n.all,
                  onChanged: _onSiteSelected,
                  hintText: l10n.selectSite,
                ),
              ),
            ),
          if (widget.showSelectEmployeeFilter)
            InputFieldDecoration(
              labelText: l10n.selectEmployee,
              child: ValueListenableBuilder<List<GuardResponseData>>(
                valueListenable: _filteredGuardsNotifier,
                builder: (_, guards, _) => ValueListenableBuilder<GuardResponseData?>(
                  valueListenable: _guardNotifier,
                  builder: (_, guard, _) => CustomDropDown<GuardResponseData?>(
                    dropDownPadding: false,
                    enableSearch: true,
                    items: [null, ...guards],
                    value: guard,
                    noDataText: l10n.noEmployeeAvailable,
                    itemModel: (g) => g?.nameWithEmail ?? l10n.all,
                    onChanged: _onGuardSelected,
                    hintText: l10n.selectEmployee,
                  ),
                ),
              ),
            ),
          if (widget.showActiveStatusFilter)
            InputFieldDecoration(
              labelText: l10n.status,
              child: ValueListenableBuilder<String?>(
                valueListenable: _activeStatusNotifier,
                builder: (_, status, _) => CustomDropDown<String?>(
                  dropDownPadding: false,
                  items: activeStatusItems,
                  value: status,
                  noDataText: l10n.noSiteAvailable,
                  onChanged: (v) => _activeStatusNotifier.value = (v == l10n.all) ? null : v,
                  hintText: l10n.status,
                ),
              ),
            ),
          if (widget.showTasksStatusFilter)
            InputFieldDecoration(
              labelText: l10n.status,
              child: ValueListenableBuilder<String?>(
                valueListenable: _tasksStatusNotifier,
                builder: (_, status, _) => CustomDropDown<String?>(
                  dropDownPadding: false,
                  items: tasksStatusItems,
                  value: status,
                  noDataText: l10n.noSiteAvailable,
                  onChanged: (v) => _tasksStatusNotifier.value = (v == l10n.all) ? null : v,
                  hintText: l10n.status,
                ),
              ),
            ),
          if (widget.showApprovalStatusFilter)
            InputFieldDecoration(
              labelText: l10n.approvalStatus,
              child: ValueListenableBuilder<String?>(
                valueListenable: _approvalStatusNotifier,
                builder: (_, status, _) => CustomDropDown<String?>(
                  dropDownPadding: false,
                  items: approvalStatusItems,
                  value: status,
                  noDataText: 'No Status Available',
                  onChanged: (v) => _approvalStatusNotifier.value = (v == l10n.all) ? null : v,
                  hintText: l10n.approvalStatus,
                ),
              ),
            ),
          CommonDateRangeRow(
            fromDateController: widget.fromDateController,
            toDateController: widget.toDateController,
            firstDate: widget.joinDate,
            lastDate: _now.copyWith(year: _now.year + 5),
          ),
        ],
      ),
    );
  }
}

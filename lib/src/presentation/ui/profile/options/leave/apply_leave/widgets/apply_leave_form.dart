import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/holiday_response.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/apply_leave/logic/apply_leave_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/apply_leave/logic/apply_leave_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/apply_leave/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/guard_selection.dart';
import 'package:syncfusion_flutter_datepicker/datepicker.dart';

class LeaveForm extends StatefulWidget {
  const LeaveForm({super.key, this.userType, required this.args});

  final UserType? userType;
  final LeaveResponseData args;

  @override
  State<LeaveForm> createState() => _LeaveFormState();
}

class _LeaveFormState extends State<LeaveForm> with TickerProviderStateMixin {
  late final TextEditingController _leaveTypeController;
  late final TextEditingController _noteController;
  late final TextEditingController _guardDocumentsController;
  late final TextEditingController _guardController;

  final List<String> tabs = [LeaveType.fullDay.getLocalizedValue(), LeaveType.custom.getLocalizedValue()];

  late final FocusNode _leaveTypeFocusNode;
  late final FocusNode _noteFocusNode;
  late final FocusNode _guardDocumentsFocusNode;
  String? timezone;

  bool get _isPersonalLeave {
    final currentUserId = DependencyHelper.instance<LocalStorageService>().userData?.id;
    return isPersonalSiteSupervisorLeave(
      userType: widget.userType?.value,
      currentUserId: currentUserId,
      leave: widget.args,
    );
  }

  bool get _enforcesAdvanceNotice =>
      widget.userType == UserType.guard || widget.userType == UserType.siteSupervisor;

  bool get _isEditingLeave => (widget.args.moduleType ?? FormActionType.add.value) == FormActionType.edit.value;

  bool _hasSelectedLeaveSubject(String guardLabel) {
    if (widget.userType == UserType.guard || _isPersonalLeave) return true;
    return guardLabel.trim().isNotEmpty;
  }

  bool get isReadOnly {
    if (_isPersonalLeave) return false;
    final locksExistingLeave = {
      UserType.company,
      UserType.companyRole,
      UserType.siteSupervisor,
    }.contains(widget.userType);
    return _isEditingLeave && locksExistingLeave;
  }

  @override
  void initState() {
    super.initState();
    timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final cubit = context.read<LeaveCubit>();
    final state = cubit.state;

    final args = widget.args;
    final isEdit = (args.moduleType ?? FormActionType.add.value) == FormActionType.edit.value;

    WidgetsBinding.instance.addPostFrameCallback((_) {
      cubit.loadHolidays();
      if ({UserType.companyRole, UserType.company, UserType.siteSupervisor}.contains(widget.userType) &&
          !_isPersonalLeave) {
        cubit.getGuardList();
      }
      if ({UserType.companyRole, UserType.company}.contains(widget.userType)) {
        cubit.getSiteSupervisorList();
      }

      if (widget.userType == UserType.guard || _isPersonalLeave) {
        final selfId = _isPersonalLeave ? DependencyHelper.instance<LocalStorageService>().userData?.id : null;
        cubit.getAvailableLeaves(guardId: selfId);
        if (!isEdit) cubit.setGuardControllerData();
      }
    });
    _guardController = TextEditingController(text: isEdit ? args.userId?.name : state.guard.value);
    _leaveTypeController = TextEditingController(
      text: isEdit ? _editedLeaveTypeLabel(args) : state.leaveType.value,
    );
    _noteController = TextEditingController(text: isEdit ? args.reason : state.note.value);
    _guardDocumentsController = TextEditingController();

    _leaveTypeFocusNode = FocusNode();
    _noteFocusNode = FocusNode();
    _guardDocumentsFocusNode = FocusNode();
    if (isEdit) {
      _setEditData(cubit, args, _leaveTypeController);
    }
  }

  void _setEditData(LeaveCubit cubit, LeaveResponseData args, TextEditingController leaveTypeController) {
    cubit.setData(
      context: context,
      leaveDocuments: args.attachments,
      selectImageList: args.attachments
          .map((e) => e.fileUrl)
          .whereType<String>()
          .where((url) => url.isNotEmpty)
          .toList(),
      guard: args.userId?.name ?? '',
      note: args.reason ?? '',
      leaveDaysCount: args.totalDays ?? 0.0,
      leaveStartDate: DateTime.parse(
        args.leaveDate?[0].date ?? '',
      ).convertUtcToZone(timezone ?? '', 'yyy-MM-dd HH:mm:ss.SSS'),
      leaveEndDate: DateTime.parse(
        args.leaveDate?[(args.leaveDate?.length ?? 1) - 1].date ?? '',
      ).convertUtcToZone(timezone ?? '', 'yyy-MM-dd HH:mm:ss.SSS'),
      leaveDate: args.leaveDate ?? [],
      leaveTypeController: leaveTypeController,
      leaveType: args.leaveType ?? LeaveRequestType.unpaid,
    );
    if (cubit.state.assigneeUserType == UserType.siteSupervisor.value && !_isPersonalLeave) return;
    cubit.getAvailableLeaves(guardId: args.userId?.id).then((_) {
      if (!mounted) return;
      final matchedType = _matchEditedLeaveType(cubit.state.leaveTypesList, args);
      if (matchedType == null) return;
      leaveTypeController.text = matchedType.leaveName;
      cubit.onLeaveTypeChanged(matchedType.leaveName);
    });
  }

  String _editedLeaveTypeLabel(LeaveResponseData args) {
    final leaveName = args.leaveName?.trim();
    if (leaveName != null && leaveName.isNotEmpty) return leaveName;
    return args.leaveType?.getLocalizedValue() ?? '';
  }

  /// Prefer the saved policy type. Category is only used when that category has one type,
  /// so Casual is not substituted for Sick when both are paid.
  LeaveTypeData? _matchEditedLeaveType(List<LeaveTypeData> types, LeaveResponseData args) {
    final typeId = args.companyLeaveTypeId?.trim();
    if (typeId != null && typeId.isNotEmpty) {
      final byId = types.firstWhereOrNull((e) => e.id == typeId);
      if (byId != null) return byId;
    }

    final leaveName = args.leaveName?.trim();
    if (leaveName != null && leaveName.isNotEmpty) {
      final byName = types.firstWhereOrNull((e) => e.leaveName.trim() == leaveName);
      if (byName != null) return byName;
    }

    final leaveCode = args.leaveCode?.trim();
    if (leaveCode != null && leaveCode.isNotEmpty) {
      final byCode = types.firstWhereOrNull((e) => e.leaveCode.trim() == leaveCode);
      if (byCode != null) return byCode;
    }

    final sameCategory = types.where((e) => e.leaveType == args.leaveType?.value).toList();
    if (sameCategory.length == 1) return sameCategory.first;
    return null;
  }

  @override
  void dispose() {
    _leaveTypeController.dispose();
    _noteController.dispose();
    _guardDocumentsController.dispose();
    _guardController.dispose();
    _leaveTypeFocusNode.dispose();
    _noteFocusNode.dispose();
    _guardDocumentsFocusNode.dispose();

    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    return AutofillGroup(
      child: Column(
        spacing: Spacing.xLarge,
        children: [
          BlocSelector<
            LeaveCubit,
            LeaveState,
            ({
              List<LeaveTypeData> leaveTypesList,
              bool isLoading,
              LeaveData? leaveTypeData,
              int assigneeUserType,
              String guard,
            })
          >(
            selector: (state) {
              return (
                leaveTypesList: state.leaveTypesList,
                isLoading: state.isLoading,
                leaveTypeData: state.leaveTypeData,
                assigneeUserType: state.assigneeUserType,
                guard: state.guard.value,
              );
            },
            builder: (context, state) {
              if (state.isLoading ||
                  state.leaveTypesList.isNotEmpty ||
                  state.leaveTypeData == null ||
                  !_hasSelectedLeaveSubject(state.guard)) {
                return const SizedBox.shrink();
              }
              final zeroLeaveBalance = hasZeroLeaveBalance(
                isEdit: _isEditingLeave,
                isLoading: state.isLoading,
                hasSelectedPerson: _hasSelectedLeaveSubject(state.guard),
                leaveTypeData: state.leaveTypeData,
              );
              if (zeroLeaveBalance ||
                  state.assigneeUserType == UserType.siteSupervisor.value ||
                  _isPersonalLeave) {
                return const SizedBox.shrink();
              }
              return Container(
                padding: const EdgeInsets.all(Spacing.normal),
                decoration: BoxDecoration(
                  color: context.colorScheme.errorContainer,
                  borderRadius: ShapeBorderRadius.medium,
                  border: Border.all(color: context.colorScheme.error),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(Icons.warning_amber_rounded, color: context.colorScheme.onErrorContainer),
                    const Gap(Spacing.small),
                    Expanded(
                      child: Text(
                        localizations.noLeavePolicyAssigned,
                        style: context.textTheme.bodyMedium?.copyWith(
                          color: context.colorScheme.onErrorContainer,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ),
                  ],
                ),
              );
            },
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if ({UserType.companyRole, UserType.company, UserType.siteSupervisor}.contains(widget.userType) &&
                  !_isPersonalLeave) ...[
                if ({UserType.companyRole, UserType.company}.contains(widget.userType)) ...[
                  BlocSelector<LeaveCubit, LeaveState, int>(
                    selector: (state) => state.assigneeUserType,
                    builder: (context, assigneeUserType) {
                      final isSupervisorSubject = assigneeUserType == UserType.siteSupervisor.value;
                      final isEdit = widget.args.moduleType == FormActionType.edit.value;
                      final selectedLabel = isSupervisorSubject ? localizations.siteSupervisor : localizations.employee;
                      return InputFieldDecoration(
                        labelText: localizations.assigneeType,
                        child: CustomDropDown<String>(
                          dropDownPadding: false,
                          isReadOnly: isEdit,
                          canPick: !isEdit,
                          items: TaskAssigneeType.values.map((type) => type.label).toList(),
                          value: selectedLabel,
                          hintText: localizations.selectAssigneeType,
                          onChanged: (value) {
                            if (isEdit) return;
                            final type = TaskAssigneeType.fromLabel(value?.toString() ?? '');
                            if (type == null || type.userType == assigneeUserType) return;
                            context.read<LeaveCubit>().onAssigneeTypeChanged(type.userType);
                            _guardController.clear();
                            _leaveTypeController.clear();
                          },
                        ),
                      );
                    },
                  ),
                  const Gap(Spacing.medium),
                ],
                BlocSelector<
                  LeaveCubit,
                  LeaveState,
                  ({
                    ExtraInput guard,
                    List<GuardResponseData> guardList,
                    List<SiteSupervisorListItem> siteSupervisorList,
                    int assigneeUserType,
                  })
                >(
                  selector: (state) => (
                    guard: state.guard,
                    guardList: state.guardList,
                    siteSupervisorList: state.siteSupervisorList,
                    assigneeUserType: state.assigneeUserType,
                  ),
                  builder: (context, value) {
                    final guardValue = value.guard;
                    if (_guardController.text != guardValue.value) {
                      _guardController.text = guardValue.value;
                    }
                    final isSupervisorSubject = value.assigneeUserType == UserType.siteSupervisor.value;
                    final cubit = context.read<LeaveCubit>();
                    final items = isSupervisorSubject
                        ? value.siteSupervisorList
                              .map(cubit.supervisorPickerLabel)
                              .where((label) => label.isNotEmpty)
                              .toList()
                        : guardPickerItems(
                            value.guardList,
                            includeId: cubit.state.args?.userId?.id,
                          );
                    return InputFieldDecoration(
                      labelText: isSupervisorSubject ? localizations.siteSupervisor : localizations.employee,
                      child: CommonTextField(
                        controller: _guardController,
                        readOnly: true,
                        hintText: isSupervisorSubject ? localizations.selectSiteSupervisor : localizations.selectEmployee,
                        onTap: () async {
                          if (cubit.state.args?.moduleType != FormActionType.edit.value) {
                            context
                                .push(
                                  '${context.currentPath}/common-list',
                                  extra: CommonListArgs(
                                    data: items,
                                    title: isSupervisorSubject ? localizations.siteSupervisorList : localizations.employeeList,
                                    selectedItem: guardValue.value,
                                  ),
                                )
                                .then((value) async {
                                  if (value != null) {
                                    if (context.mounted) {
                                      if (isSupervisorSubject) {
                                        context.read<LeaveCubit>().onSupervisorChanged(value.toString());
                                      } else {
                                        context.read<LeaveCubit>().onGuardChanged(value.toString());
                                      }
                                      _guardController.text = value.toString();
                                      _leaveTypeController.clear();
                                    }
                                  }
                                });
                          }
                        },
                        textInputAction: TextInputAction.next,
                        onChanged: (value) {
                          if (isSupervisorSubject) {
                            context.read<LeaveCubit>().onSupervisorChanged(value);
                          } else {
                            context.read<LeaveCubit>().onGuardChanged(value);
                          }
                        },
                      ),
                    );
                  },
                ),
                const Gap(Spacing.medium),
              ],
              InputFieldDecoration(
                labelText: localizations.selectDate,
                child: DateRangeCard(leaveTypeController: _leaveTypeController, readOnly: isReadOnly),
              ),
              BlocSelector<
                LeaveCubit,
                LeaveState,
                ({
                  int assigneeUserType,
                  bool schedulesLoaded,
                  List<ScheduleResponseData> schedules,
                  String startDate,
                  String endDate,
                  List<int> weekOffDays,
                })
              >(
                selector: (state) => (
                  assigneeUserType: state.assigneeUserType,
                  schedulesLoaded: state.subjectSchedulesLoaded,
                  schedules: state.subjectSchedules,
                  startDate: state.startDate.value,
                  endDate: state.endDate.value,
                  weekOffDays: state.selectedWeekOffDays,
                ),
                builder: (context, data) {
                  final message = siteSupervisorScheduleWarning(
                    showWarnings:
                        data.assigneeUserType == UserType.guard.value &&
                        context.read<LeaveCubit>().showsGuardSiteScheduleWarning,
                    isEdit: _isEditingLeave,
                    schedulesLoaded: data.schedulesLoaded,
                    schedules: data.schedules,
                    startValue: data.startDate,
                    endValue: data.endDate,
                    weekOffDays: data.weekOffDays,
                    timezone: timezone ?? '',
                    localizations: localizations,
                  );
                  if (message == null) return const SizedBox.shrink();
                  return Padding(
                    padding: const EdgeInsets.only(top: Spacing.xSmall),
                    child: Text(
                      message,
                      style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error),
                    ),
                  );
                },
              ),
              BlocSelector<LeaveCubit, LeaveState, ({int leaveDays, int applyBeforeDays})?>(
                selector: (state) {
                  if (!_enforcesAdvanceNotice) return null;
                  final now = getTimezoneCurrentDate(timezone ?? '');
                  return state.advanceNoticeViolation(DateTime(now.year, now.month, now.day));
                },
                builder: (context, violation) {
                  if (violation == null) return const SizedBox.shrink();
                  return Padding(
                    padding: const EdgeInsets.only(top: Spacing.xSmall),
                    child: Text(
                      localizations.advanceNoticeRuleHint(violation.leaveDays, violation.applyBeforeDays),
                      style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error),
                    ),
                  );
                },
              ),
              const Gap(Spacing.medium),
              InputFieldDecoration(
                labelText: localizations.leaveTypeTitle,
                child:
                    BlocSelector<
                      LeaveCubit,
                      LeaveState,
                      ({
                        ExtraInput leaveType,
                        LeaveData? leaveTypeData,
                        List<LeaveTypeData> leaveTypesList,
                        bool isLoading,
                        int assigneeUserType,
                        String guard,
                      })
                    >(
                      selector: (state) => (
                        leaveType: state.leaveType,
                        leaveTypeData: state.leaveTypeData,
                        leaveTypesList: state.leaveTypesList,
                        isLoading: state.isLoading,
                        assigneeUserType: state.assigneeUserType,
                        guard: state.guard.value,
                      ),
                      builder: (context, value) {
                        final leaveInput = value.leaveType;
                        final leaveData = value.leaveTypeData;
                        final selectedType = leaveInput.value;
                        final leaveTypesList = value.leaveTypesList;
                        final isLoadingLeaveTypes = value.isLoading;
                        final zeroLeaveBalance = hasZeroLeaveBalance(
                          isEdit: _isEditingLeave,
                          isLoading: isLoadingLeaveTypes,
                          hasSelectedPerson: _hasSelectedLeaveSubject(value.guard),
                          leaveTypeData: leaveData,
                        );
                        final balancesEmpty = leaveData?.leaveBalancesRaw?.isEmpty ?? true;
                        final leaveTypeHint = zeroLeaveBalance && balancesEmpty
                            ? localizations.zeroLeaveBalance
                            : localizations.selectLeaveType;

                        String? balanceText;
                        if (!isLoadingLeaveTypes && selectedType.isNotEmpty) {
                          final selectedLeaveType = leaveTypesList.firstWhereOrNull((e) => e.leaveName == selectedType);
                          if (selectedLeaveType != null) {
                            final rawBalanceItem =
                                leaveData?.leaveBalancesRaw?.firstWhereOrNull((e) {
                                      if (e is! Map<String, dynamic>) return false;
                                      final bId =
                                          e['companyLeaveTypeId'] ??
                                          e['leaveTypeId'] ??
                                          e['_id'] ??
                                          e['companyLeaveType'];
                                      return bId?.toString() == selectedLeaveType.id;
                                    })
                                    as Map<String, dynamic>?;

                            if (rawBalanceItem != null) {
                              final remainingVal = rawBalanceItem['remaining'] ?? rawBalanceItem['remainingDays'];
                              balanceText = '${localizations.available}: ${remainingVal ?? 0} ${localizations.days}';
                            } else {
                              if (selectedLeaveType.leaveType == 2) {
                                balanceText = '${localizations.available}: ∞';
                              } else {
                                final requestType = LeaveRequestType.values.firstWhereOrNull(
                                  (e) => e.value == selectedLeaveType.leaveType,
                                );
                                final categoryLabel = requestType?.getLocalizedValue() ?? '';
                                balanceText =
                                    '${localizations.available}: ${selectedLeaveType.numberOfDaysPerYear} ${localizations.days} ($categoryLabel)';
                              }
                            }
                          }
                        }

                        return Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            CommonTextField(
                              controller: _leaveTypeController,
                              focusNode: _leaveTypeFocusNode,
                              hintText: leaveTypeHint,
                              textInputAction: TextInputAction.next,
                              readOnly: true,
                              onTap: isLoadingLeaveTypes || (zeroLeaveBalance && balancesEmpty)
                                  ? null
                                  : _showLeaveTypeDialog,
                              onChanged: (value) => context.read<LeaveCubit>().onLeaveTypeChanged(value),
                              errorText: leaveInput.getErrorMessage(context),
                              suffixIconConstraints: const BoxConstraints(
                                minHeight: 24,
                                minWidth: 36,
                                maxHeight: 24,
                                maxWidth: 36,
                              ),
                              suffixIcon: isLoadingLeaveTypes
                                  ? const Center(
                                      child: SizedBox(
                                        height: 16,
                                        width: 16,
                                        child: CircularProgressIndicator(strokeWidth: 2),
                                      ),
                                    )
                                  : SvgImageFromAsset.square(
                                      SvgIcons.icnArrowDown,
                                      color: context.colorScheme.onSurface,
                                    ),
                            ),
                            if (balanceText != null) ...[
                              const Gap(Spacing.xSmall),
                              Row(
                                children: [
                                  Icon(Icons.info_outline, size: 16, color: context.colorScheme.onPrimaryContainer),
                                  const Gap(Spacing.xSmall),
                                  Text(
                                    balanceText,
                                    style: context.textTheme.bodySmall?.copyWith(
                                      color: context.colorScheme.onPrimaryContainer,
                                      fontWeight: FontWeight.w500,
                                    ),
                                  ),
                                ],
                              ),
                            ],
                            if (zeroLeaveBalance) ...[
                              const Gap(Spacing.xSmall),
                              Text(
                                localizations.zeroLeaveBalance,
                                style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error),
                              ),
                            ],
                          ],
                        );
                      },
                    ),
              ),
              BlocSelector<LeaveCubit, LeaveState, ({int selectedIndex, ExtraInput? startDate, ExtraInput? endDate})>(
                selector: (state) =>
                    (selectedIndex: state.selectedIndex, startDate: state.startDate, endDate: state.endDate),
                builder: (context, data) {
                  final startDate = data.startDate?.value;
                  final endDate = data.endDate?.value;
                  final selectedIndex = data.selectedIndex;

                  if (startDate.isNullOrEmpty || endDate.isNullOrEmpty) return const SizedBox.shrink();

                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Gap(Spacing.medium),
                      Column(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(4),
                            decoration: BoxDecoration(
                              color: context.colorScheme.surfaceContainerHigh,
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Row(
                              children: List.generate(tabs.length, (index) {
                                final isSelected = index == selectedIndex;
                                return Expanded(
                                  child: GestureDetector(
                                    onTap: () {
                                      final cubit = context.read<LeaveCubit>();
                                      cubit.onSelectedIndexChanged(index, context);
                                    },
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(vertical: 10),
                                      decoration: BoxDecoration(
                                        color: isSelected ? context.colorScheme.surfaceContainer : Colors.transparent,
                                        borderRadius: ShapeBorderRadius.medium,
                                        boxShadow: isSelected
                                            ? [
                                                BoxShadow(
                                                  color: Colors.black.applyOpacity(0.04),
                                                  offset: const Offset(0, 2),
                                                  blurRadius: 6,
                                                ),
                                              ]
                                            : [],
                                      ),
                                      alignment: Alignment.center,
                                      child: Text(
                                        tabs[index],
                                        style: TextStyle(
                                          fontWeight: isSelected ? FontWeight.w700 : FontWeight.w600,
                                          color: isSelected
                                              ? context.colorScheme.primary
                                              : context.colorScheme.onSurfaceVariant,
                                        ),
                                      ),
                                    ),
                                  ),
                                );
                              }),
                            ),
                          ),
                          if (selectedIndex == 1) ...[
                            const Gap(Spacing.medium),
                            _CustomView(leaveTypeController: _leaveTypeController, readOnly: isReadOnly),
                          ] else ...[
                            const _NonWorkingDateBanners(),
                          ],
                        ],
                      ),
                      const Gap(Spacing.medium),
                      BlocSelector<LeaveCubit, LeaveState, ({double leaveDaysCount, String startDate, String endDate})>(
                        selector: (state) => (
                          leaveDaysCount: state.leaveDaysCount,
                          startDate: state.startDate.value,
                          endDate: state.endDate.value,
                        ),
                        builder: (context, data) {
                          final leaveCubit = context.read<LeaveCubit>();
                          final weekOffDays = leaveCubit.weekOffDays;
                          final showNonWorkingNote =
                              data.leaveDaysCount == 0 &&
                              hasOnlyNonWorkingDaysInRange(
                                start: data.startDate,
                                end: data.endDate,
                                weekOffDays: weekOffDays,
                              );

                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Icon(Icons.history, color: context.colorScheme.onPrimaryContainer),
                                  const SizedBox(width: Spacing.xSmall),
                                  LinkText(
                                    spans: [
                                      TextSpan(
                                        text: localizations.youAreRequestingFor,
                                        style: TextStyle(color: context.colorScheme.onSurface),
                                      ),
                                      TextSpan(
                                        text:
                                            ' ${data.leaveDaysCount % 1 == 0 ? data.leaveDaysCount.toInt() : data.leaveDaysCount} ${localizations.day}${data.leaveDaysCount > 1 ? 's' : ''} ',
                                        style: TextStyle(
                                          color: context.colorScheme.onSurface,
                                          fontWeight: FontWeight.bold,
                                        ),
                                      ),
                                      TextSpan(
                                        text: localizations.leave,
                                        style: TextStyle(color: context.colorScheme.onSurface),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                              if (showNonWorkingNote) ...[
                                const Gap(Spacing.small),
                                _NonWorkingDaysNote(message: localizations.leaveRequestIncludesNonWorkingDays),
                              ],
                            ],
                          );
                        },
                      ),
                    ],
                  );
                },
              ),
              const Gap(Spacing.medium),
              InputFieldDecoration(
                labelText: localizations.noteToApprover,
                child: BlocSelector<LeaveCubit, LeaveState, ExtraInput>(
                  selector: (state) => state.note,
                  builder: (context, noteInput) {
                    return CommonTextField(
                      controller: _noteController,
                      focusNode: _noteFocusNode,
                      hintText: localizations.exNeedToAttendAFamilyFunction,
                      inputFormatters: [LengthLimitingTextInputFormatter(300)],
                      textInputAction: TextInputAction.done,
                      readOnly: isReadOnly,
                      onChanged: (value) => context.read<LeaveCubit>().onNoteChanged(value),
                      errorText: noteInput.getErrorMessage(context),
                      maxLines: 5,
                    );
                  },
                ),
              ),
              const Gap(Spacing.medium),
              BlocSelector<
                LeaveCubit,
                LeaveState,
                ({List<dynamic> filePathList, bool requiresDocument})
              >(
                selector: (state) => (filePathList: state.selectImageList, requiresDocument: state.requiresDocument),
                builder: (context, stateData) {
                  final filePathList = stateData.filePathList;
                  final documentError = stateData.requiresDocument && filePathList.isEmpty
                      ? localizations.pleaseSelectDocument
                      : null;
                  return InputFieldDecoration(
                    labelText: localizations.leaveDocuments,
                    isRequired: stateData.requiresDocument,
                    child: filePathList.isNotEmpty
                        ? BuildFileGrid(
                            showUploadFileButton: !isReadOnly,
                            showRemoveImageButton: !isReadOnly,
                            onDocumentTap: (filePath) {
                              context.push('${context.currentPath}/document-view', extra: filePath);
                            },
                            onRemoveFile: (index) {
                              context.read<LeaveCubit>().removeFile(index);
                            },
                            selectImageList: filePathList,
                            onAddMoreDocuments: () {
                              if (filePathList.length < 6) {
                                storagePermission(context, () async {
                                  List<dynamic>? files = await pickFiles(
                                    context: context,
                                    allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp', 'pdf'],
                                    allowMultiple: true,
                                    maxFileSizeMb: 30,
                                    maxFilesCount: 6,
                                    currentFileCount: filePathList.length,
                                  );
                                  if (context.mounted && (files).isNotEmpty) {
                                    context.read<LeaveCubit>().addToFiles(files);
                                    FocusManager.instance.primaryFocus?.requestFocus(FocusNode());
                                  }
                                });
                              } else {
                                showErrorMessage(context: context, content: context.localizations.fileCountLimit(6));
                              }
                            },
                          )
                        : CommonTextField(
                            controller: _guardDocumentsController,
                            focusNode: _guardDocumentsFocusNode,
                            readOnly: true,
                            hintText: localizations.uploadDocuments,
                            suffixIcon: SvgImageFromAsset(
                              SvgIcons.icnUploadImage,
                              color: context.colorScheme.onSurface,
                              height: 20,
                              width: 20,
                            ),
                            onTap: isReadOnly
                                ? null
                                : () async {
                                    storagePermission(context, () async {
                                      List<dynamic>? files = await pickFiles(
                                        context: context,
                                        allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp'],
                                        allowMultiple: true,
                                        maxFileSizeMb: 30,
                                        maxFilesCount: 6,
                                        currentFileCount: filePathList.length,
                                      );
                                      if (context.mounted && (files).isNotEmpty) {
                                        context.read<LeaveCubit>().addToFiles(files);
                                        FocusManager.instance.primaryFocus?.requestFocus(FocusNode());
                                      }
                                    });
                                  },
                            textInputAction: TextInputAction.done,
                            errorText: documentError,
                          ),
                  );
                },
              ),
            ],
          ),
        ],
      ),
    );
  }

  void _showLeaveTypeDialog() {
    final formContext = context;
    final leaveData = context.read<LeaveCubit>().state.leaveTypeData;
    final cubit = context.read<LeaveCubit>();
    final state = cubit.state;

    final leaveTypes = state.leaveTypesList;
    final selectedType = state.leaveType.value;

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetContext) {
        final localizations = sheetContext.localizations;
        final colorScheme = sheetContext.colorScheme;
        final textTheme = sheetContext.textTheme;
        final maxHeight = MediaQuery.sizeOf(sheetContext).height * 0.85;

        return Container(
          constraints: BoxConstraints(maxHeight: maxHeight),
          decoration: BoxDecoration(
            color: colorScheme.surface,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Gap(Spacing.normal),
              Center(
                child: Container(
                  width: 38,
                  height: 4,
                  decoration: BoxDecoration(
                    color: colorScheme.onPrimaryContainer.applyOpacity(0.3),
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.small, Spacing.small),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        localizations.selectLeaveType,
                        style: textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800),
                      ),
                    ),
                    IconButton.filledTonal(
                      onPressed: () => sheetContext.pop(),
                      icon: Icon(Icons.close_rounded, size: 20, color: colorScheme.primary),
                      style: IconButton.styleFrom(tapTargetSize: MaterialTapTargetSize.shrinkWrap),
                    ),
                  ],
                ),
              ),
              Flexible(
                child: leaveTypes.isEmpty
                    ? Padding(
                        padding: const EdgeInsets.all(Spacing.large),
                        child: EmptyDataView(
                          icon: Icon(Icons.event_busy_outlined, size: 48, color: colorScheme.onSurfaceVariant),
                          title: localizations.noLeaveTypesFound,
                        ),
                      )
                    : ListView.separated(
                        shrinkWrap: true,
                        padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.small, Spacing.large, Spacing.small),
                        itemCount: leaveTypes.length,
                        separatorBuilder: (_, _) => const Gap(Spacing.small),
                        itemBuilder: (context, index) {
                          final item = leaveTypes[index];
                          return _LeaveTypeOptionTile(
                            item: item,
                            leaveData: leaveData,
                            isSelected: selectedType == item.leaveName,
                            onTap: () {
                              _leaveTypeController.text = item.leaveName;
                              cubit.onLeaveTypeChanged(item.leaveName);
                              sheetContext.pop();
                              WidgetsBinding.instance.addPostFrameCallback((_) {
                                if (!mounted) return;
                                FocusScope.of(formContext).requestFocus(_noteFocusNode);
                              });
                            },
                          );
                        },
                      ),
              ),
              Padding(
                padding: EdgeInsets.fromLTRB(
                  Spacing.large,
                  Spacing.small,
                  Spacing.large,
                  Spacing.large + sheetContext.bottomPadding,
                ),
                child: SizedBox(
                  width: double.infinity,
                  child: OutlinedButton(
                    style: OutlinedButton.styleFrom(
                      backgroundColor: colorScheme.surface,
                      foregroundColor: colorScheme.onSurface,
                      side: BorderSide(color: colorScheme.outline.withValues(alpha: 0.4)),
                      padding: const EdgeInsets.symmetric(vertical: Spacing.medium),
                      shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
                    ),
                    onPressed: () => sheetContext.pop(),
                    child: Text(
                      localizations.cancel,
                      style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700),
                    ),
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _LeaveTypeOptionTile extends StatelessWidget {
  const _LeaveTypeOptionTile({
    required this.item,
    required this.leaveData,
    required this.isSelected,
    required this.onTap,
  });

  final LeaveTypeData item;
  final LeaveData? leaveData;
  final bool isSelected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;

    final rawBalanceItem =
        leaveData?.leaveBalancesRaw?.firstWhereOrNull((e) {
              if (e is! Map<String, dynamic>) return false;
              final bId = e['companyLeaveTypeId'] ?? e['leaveTypeId'] ?? e['_id'] ?? e['companyLeaveType'];
              return bId?.toString() == item.id;
            })
            as Map<String, dynamic>?;

    final double allowed = rawBalanceItem != null
        ? ((rawBalanceItem['allowed'] ?? rawBalanceItem['allocatedDays']) as num?)?.toDouble() ?? 0.0
        : item.numberOfDaysPerYear.toDouble();

    final double consumed = rawBalanceItem != null
        ? ((rawBalanceItem['consumed'] ?? rawBalanceItem['takenDays']) as num?)?.toDouble() ?? 0.0
        : 0.0;

    final double remaining = rawBalanceItem != null
        ? ((rawBalanceItem['remaining'] ?? rawBalanceItem['remainingDays']) as num?)?.toDouble() ?? 0.0
        : item.numberOfDaysPerYear.toDouble();

    final isUnlimited = item.leaveType == 2;
    String formatDouble(double val) => val % 1 == 0 ? val.toInt().toString() : val.toString();
    final balanceLabel = isUnlimited
        ? '∞'
        : '${formatDouble(remaining)} ${localizations.days} ${localizations.available.toLowerCase()}';

    final requestType = LeaveRequestType.values.firstWhereOrNull((e) => e.value == item.leaveType);
    final categoryLabel = requestType?.getLocalizedValue() ?? '';

    final ({Color color, IconData icon}) categoryStyle = switch (item.leaveType) {
      0 || 2 => (color: const Color(0xFF9E9E9E), icon: Icons.info_outline_rounded),
      1 => (color: const Color(0xFF4CAF50), icon: Icons.paid_rounded),
      3 => (color: const Color(0xFFFF9800), icon: Icons.star_rate_rounded),
      4 => (color: const Color(0xFF9C27B0), icon: Icons.dashboard_customize_rounded),
      _ => (color: colorScheme.primary, icon: Icons.info_outline_rounded),
    };

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: ShapeBorderRadius.medium,
        child: Ink(
          decoration: BoxDecoration(
            color: isSelected ? colorScheme.surfaceContainerHighest : colorScheme.surfaceContainerHigh,
            borderRadius: ShapeBorderRadius.medium,
            border: isSelected ? Border.all(color: colorScheme.onSurface.withValues(alpha: 0.35), width: 1.5) : null,
          ),
          child: Padding(
            padding: const EdgeInsets.all(Spacing.medium),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(Spacing.small),
                      decoration: BoxDecoration(
                        color: categoryStyle.color.withValues(alpha: 0.12),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(categoryStyle.icon, color: categoryStyle.color, size: 20),
                    ),
                    const Gap(Spacing.medium),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            item.leaveName,
                            style: textTheme.titleSmall?.copyWith(
                              fontWeight: isSelected ? FontWeight.w800 : FontWeight.w700,
                            ),
                          ),
                          if (categoryLabel.isNotEmpty) ...[
                            const Gap(Spacing.xSmall),
                            Text(
                              categoryLabel,
                              style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant, fontSize: 12),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                ),
                const Gap(Spacing.small),
                Align(
                  alignment: AlignmentDirectional.centerEnd,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                    decoration: BoxDecoration(
                      color: isSelected ? colorScheme.onSurface : colorScheme.surfaceContainerHighest,
                      borderRadius: ShapeBorderRadius.large,
                      border: isSelected ? null : Border.all(color: colorScheme.outline.withValues(alpha: 0.2)),
                    ),
                    child: Text(
                      balanceLabel,
                      style: textTheme.labelSmall?.copyWith(
                        color: isSelected ? colorScheme.surface : colorScheme.onSurface,
                        fontWeight: FontWeight.w700,
                        fontSize: 11,
                      ),
                    ),
                  ),
                ),
                if (!isUnlimited) ...[
                  const Gap(Spacing.small),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Flexible(
                        child: Text(
                          '${formatDouble(consumed)} ${localizations.days} ${localizations.consumedTitle.toLowerCase()}',
                          style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant, fontSize: 11),
                        ),
                      ),
                      const Gap(Spacing.small),
                      Flexible(
                        child: Text(
                          '${localizations.annualQuota}: ${formatDouble(allowed)} ${localizations.days}',
                          textAlign: TextAlign.end,
                          style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant, fontSize: 11),
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _CustomView extends StatefulWidget {
  const _CustomView({required this.leaveTypeController, this.readOnly = false});

  final TextEditingController leaveTypeController;
  final bool readOnly;

  @override
  State<_CustomView> createState() => _CustomViewState();
}

class _CustomViewState extends State<_CustomView> {
  @override
  Widget build(BuildContext context) {
    return BlocSelector<
      LeaveCubit,
      LeaveState,
      ({
        ExtraInput? startDate,
        ExtraInput? endDate,
        Map<DateTime, String>? dailyDurations,
        List<int> weekOffDays,
        List<HolidayResponseData> holidays,
      })
    >(
      selector: (state) => (
        startDate: state.startDate,
        endDate: state.endDate,
        dailyDurations: state.dailyDurations,
        weekOffDays: state.selectedWeekOffDays,
        holidays: state.holidays,
      ),
      builder: (context, data) {
        final startDate = data.startDate?.value;
        final endDate = data.endDate?.value;
        final dailyDurations = data.dailyDurations ?? const <DateTime, String>{};
        if (startDate == null || startDate.isEmpty || endDate == null || endDate.isEmpty) {
          return const SizedBox.shrink();
        }

        final start = DateTime.tryParse(startDate);
        final end = DateTime.tryParse(endDate);
        if (start == null || end == null) return const SizedBox.shrink();

        final cubit = context.read<LeaveCubit>();
        final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
        final entries = buildLeaveRangeEntries(
          start: start,
          end: end,
          nonWorkingLabel: (day) => leaveNonWorkingLabel(
            day: day,
            weekOffDays: data.weekOffDays.isNotEmpty ? data.weekOffDays : cubit.weekOffDays,
            holidays: data.holidays,
            timezone: timezone,
            weekOffLabel: context.localizations.weekOff,
            holidayFallback: context.localizations.holidays,
          ),
        );
        final durationOptions = [
          LeaveOptions.fullDay.getLocalizedValue(),
          LeaveOptions.firstHalf.getLocalizedValue(),
          LeaveOptions.secondHalf.getLocalizedValue(),
        ];

        return Column(
          spacing: Spacing.small,
          children: [
            for (final entry in entries)
              if (entry is LeaveNonWorkingSpan)
                _LeaveNonWorkingBanner(text: leaveNonWorkingText(entry.start, entry.end, entry.label))
              else if (entry is LeaveWorkingDay)
                _LeaveDurationRow(
                  date: entry.date,
                  duration: _durationLabel(dailyDurations, entry.date),
                  durationOptions: durationOptions,
                  readOnly: widget.readOnly,
                  onChanged: (value) {
                    cubit.updateDailyDuration(entry.date, value, leaveTypeController: widget.leaveTypeController);
                  },
                ),
          ],
        );
      },
    );
  }

  String? _durationLabel(Map<DateTime, String> durations, DateTime date) {
    final value = durations[DateTime(date.year, date.month, date.day)];
    if (value == null) return null;
    return LeaveOptions.values
        .firstWhereOrNull((element) => element.getLocalizedValue() == value || element.title == value)
        ?.getLocalizedValue();
  }
}

class _NonWorkingDateBanners extends StatelessWidget {
  const _NonWorkingDateBanners();

  @override
  Widget build(BuildContext context) {
    return BlocSelector<
      LeaveCubit,
      LeaveState,
      ({String startDate, String endDate, List<int> weekOffDays, List<HolidayResponseData> holidays})
    >(
      selector: (state) => (
        startDate: state.startDate.value,
        endDate: state.endDate.value,
        weekOffDays: state.selectedWeekOffDays,
        holidays: state.holidays,
      ),
      builder: (context, data) {
        if (data.startDate.isEmpty || data.endDate.isEmpty) return const SizedBox.shrink();
        final start = DateTime.tryParse(data.startDate);
        final end = DateTime.tryParse(data.endDate);
        if (start == null || end == null) return const SizedBox.shrink();

        final cubit = context.read<LeaveCubit>();
        final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
        final notices = buildLeaveRangeEntries(
          start: start,
          end: end,
          nonWorkingLabel: (day) => leaveNonWorkingLabel(
            day: day,
            weekOffDays: data.weekOffDays.isNotEmpty ? data.weekOffDays : cubit.weekOffDays,
            holidays: data.holidays,
            timezone: timezone,
            weekOffLabel: context.localizations.weekOff,
            holidayFallback: context.localizations.holidays,
          ),
        ).whereType<LeaveNonWorkingSpan>().toList();
        if (notices.isEmpty) return const SizedBox.shrink();

        return Padding(
          padding: const EdgeInsets.only(top: Spacing.medium),
          child: Column(
            spacing: Spacing.small,
            children: [
              for (final notice in notices)
                _LeaveNonWorkingBanner(text: leaveNonWorkingText(notice.start, notice.end, notice.label)),
            ],
          ),
        );
      },
    );
  }
}

class _LeaveDurationRow extends StatelessWidget {
  const _LeaveDurationRow({
    required this.date,
    required this.duration,
    required this.durationOptions,
    required this.readOnly,
    required this.onChanged,
  });

  final DateTime date;
  final String? duration;
  final List<String> durationOptions;
  final bool readOnly;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Flexible(
          child: Padding(
            padding: const EdgeInsets.only(top: Spacing.normal),
            child: Text(
              DateFormat('dd-MM-yyyy').format(date),
              style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onPrimaryContainer),
            ),
          ),
        ),
        Flexible(
          child: CustomDropDown(
            items: durationOptions,
            value: duration,
            dropDownPadding: false,
            canPick: !readOnly,
            onChanged: (value) {
              if (readOnly || value == null) return;
              onChanged(value);
            },
            hintText: LeaveOptions.fullDay.getLocalizedValue(),
          ),
        ),
      ],
    );
  }
}

class _LeaveNonWorkingBanner extends StatelessWidget {
  const _LeaveNonWorkingBanner({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    final isDark = context.colorScheme.brightness == Brightness.dark;
    final background = isDark ? const Color(0xFF3A2A12) : const Color(0xFFFFF8E8);
    final border = isDark ? const Color(0xFFD4A017) : const Color(0xFFF5C16C);
    final foreground = isDark ? const Color(0xFFF5C16C) : const Color(0xFF8A5A00);

    return CustomPaint(
      foregroundPainter: _DashedRRectPainter(color: border, radius: RadiusValues.medium),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.normal),
        decoration: BoxDecoration(color: background, borderRadius: ShapeBorderRadius.medium),
        child: Text(
          text,
          style: context.textTheme.bodySmall?.copyWith(color: foreground, fontWeight: FontWeight.w600),
        ),
      ),
    );
  }
}

class _DashedRRectPainter extends CustomPainter {
  const _DashedRRectPainter({required this.color, required this.radius});

  final Color color;
  final Radius radius;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.2;
    final path = Path()..addRRect(RRect.fromRectAndRadius(Offset.zero & size, radius));
    const dash = 5.0;
    const gap = 4.0;
    for (final metric in path.computeMetrics()) {
      var distance = 0.0;
      while (distance < metric.length) {
        final next = distance + dash > metric.length ? metric.length : distance + dash;
        canvas.drawPath(metric.extractPath(distance, next), paint);
        distance = next + gap;
      }
    }
  }

  @override
  bool shouldRepaint(covariant _DashedRRectPainter oldDelegate) => oldDelegate.color != color;
}

String? leaveNonWorkingLabel({
  required DateTime day,
  required List<int> weekOffDays,
  required List<HolidayResponseData> holidays,
  required String timezone,
  required String weekOffLabel,
  required String holidayFallback,
}) {
  final dayKey = DateTime(day.year, day.month, day.day);
  String? holidayLabel;
  for (final holiday in holidays) {
    final raw = holiday.date;
    if (raw == null) continue;
    final local = raw.toCompanyTimeZone(timezone);
    final holidayDay = DateTime(local.year, local.month, local.day);
    if (holidayDay != dayKey) continue;
    final title = holiday.title?.trim();
    holidayLabel = (title == null || title.isEmpty) ? holidayFallback : title;
    break;
  }
  final weekOff = isWeekOffDay(dayKey, weekOffDays);
  if (holidayLabel != null && weekOff) return '$weekOffLabel · $holidayLabel';
  if (holidayLabel != null) return holidayLabel;
  if (weekOff) return weekOffLabel;
  return null;
}

String leaveNonWorkingText(DateTime start, DateTime end, String label) {
  final format = DateFormat('dd-MM-yyyy');
  final startDay = DateTime(start.year, start.month, start.day);
  final endDay = DateTime(end.year, end.month, end.day);
  if (startDay == endDay) return '${format.format(startDay)} $label';
  return '${format.format(startDay)} - ${format.format(endDay)} $label';
}

class DateRangeCard extends StatefulWidget {
  const DateRangeCard({super.key, required this.leaveTypeController, this.readOnly = false});

  final TextEditingController leaveTypeController;
  final bool readOnly;

  @override
  State<DateRangeCard> createState() => _DateRangeCardState();
}

class _DateRangeCardState extends State<DateRangeCard> {
  DateTime? tempDate;
  PickerDateRange? tempRange;
  UserType? userType;

  @override
  void initState() {
    final userData = context.read<UserProfileBloc>().state.data;
    userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    super.initState();
  }

  void _onSelectionChanged(DateRangePickerSelectionChangedArgs args) {
    final dynamic value = args.value;
    if (value is DateTime) {
      tempDate = value;
    } else if (value is PickerDateRange) {
      tempRange = value;
    }
  }

  void _handleSubmit(PickerDateRange range) {
    final cubit = context.read<LeaveCubit>();
    cubit.clearDates();
    cubit.onSelectedIndexChanged(0, context);

    final startDate = range.startDate;
    final endDate = range.endDate ?? range.startDate;

    if (startDate != null && endDate != null) {
      if (endDate.isBefore(startDate)) {
        showErrorMessage(context: context, content: context.localizations.endDateCannotBeEarlierThanStartDate);
        return context.pop();
      }

      final days = calculateDaysBetween(
        startDate.toString(),
        endDate.toString(),
        weekOffDays: context.read<LeaveCubit>().weekOffDays,
      );

      cubit.setStartDate(startDate, leaveTypeController: widget.leaveTypeController, context: context);

      cubit.setEndDate(endDate, days.toDouble(), leaveTypeController: widget.leaveTypeController, context: context);

      context.pop();
    }
  }

  String? _formatDate(dynamic date) {
    if (date == null) return null;

    DateTime? parsedDate;

    if (date is DateTime) {
      parsedDate = date;
    } else if (date is String) {
      try {
        parsedDate = DateTime.parse(date);
      } catch (e) {
        return null;
      }
    } else {
      return null;
    }

    return DateFormat('dd MMM').format(parsedDate);
  }

  DateTime get _companyToday {
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final now = getTimezoneCurrentDate(timezone);
    return DateTime(now.year, now.month, now.day);
  }

  bool get _usesCompanyDateWindow {
    final leaveArgs = context.read<LeaveCubit>().args;
    final currentUserId = DependencyHelper.instance<LocalStorageService>().userData?.id;
    if (isPersonalSiteSupervisorLeave(userType: userType?.value, currentUserId: currentUserId, leave: leaveArgs)) {
      return false;
    }
    return userType == UserType.company || userType == UserType.companyRole || userType == UserType.siteSupervisor;
  }

  /// Same window as apply-leave: 5 days back for an employee, one calendar month back for
  /// company, supervisor, and site, and 3 calendar months ahead for every role.
  DateTime get maxDate => _shiftCalendarMonths(_companyToday, 3);

  DateTime get minDate {
    final today = _companyToday;
    final windowMin = _usesCompanyDateWindow
        ? _shiftCalendarMonths(today, -1)
        : today.subtract(const Duration(days: 5));
    final joinDate = context.read<LeaveCubit>().state.selectedJoinDate;
    if (joinDate == null) return windowMin;
    final joinDay = DateTime(joinDate.year, joinDate.month, joinDate.day);
    if (!joinDay.isAfter(windowMin)) return windowMin;
    if (joinDay.isAfter(maxDate)) return maxDate;
    return joinDay;
  }

  DateTime _shiftCalendarMonths(DateTime date, int months) {
    var year = date.year;
    var month = date.month + months;
    while (month > 12) {
      month -= 12;
      year += 1;
    }
    while (month < 1) {
      month += 12;
      year -= 1;
    }
    final lastDay = DateTime(year, month + 1, 0).day;
    final day = date.day > lastDay ? lastDay : date.day;
    return DateTime(year, month, day);
  }

  String? _leaveBalanceSummary(LeaveState state, AppLocalizations localizations, List<int> weekOffDays) {
    final selectedType = state.leaveType.value;
    if (selectedType.isEmpty) return null;

    final selectedLeaveType = state.leaveTypesList.firstWhereOrNull((e) => e.leaveName == selectedType);
    if (selectedLeaveType == null) return null;

    final leaveData = state.leaveTypeData;
    final rawBalanceItem =
        leaveData?.leaveBalancesRaw?.firstWhereOrNull((e) {
              if (e is! Map<String, dynamic>) return false;
              final bId = e['companyLeaveTypeId'] ?? e['leaveTypeId'] ?? e['_id'] ?? e['companyLeaveType'];
              return bId?.toString() == selectedLeaveType.id;
            })
            as Map<String, dynamic>?;

    final String balancePart;
    if (selectedLeaveType.leaveType == 2) {
      balancePart = '∞';
    } else if (rawBalanceItem != null) {
      final remainingVal = rawBalanceItem['remaining'] ?? rawBalanceItem['remainingDays'];
      balancePart = '${remainingVal ?? 0} ${localizations.days} ${localizations.available.toLowerCase()}';
    } else {
      balancePart =
          '${selectedLeaveType.numberOfDaysPerYear} ${localizations.days} ${localizations.available.toLowerCase()}';
    }

    final summary = '${localizations.leaveBalance}: $balancePart';
    if (tempRange?.startDate != null) {
      final start = tempRange!.startDate!;
      final end = tempRange!.endDate ?? start;
      final days = calculateDaysBetween(start.toString(), end.toString(), weekOffDays: weekOffDays);
      return '$summary · $days ${localizations.days}';
    }
    return summary;
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final localizations = context.localizations;

    return Container(
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainer,
        borderRadius: ShapeBorderRadius.medium,
        border: Border.all(color: colorScheme.outline.applyOpacity(0.08)),
        boxShadow: [BoxShadow(color: Colors.black.applyOpacity(0.02), offset: const Offset(0, 4), blurRadius: 10)],
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: widget.readOnly
              ? null
              : () {
                  final state = context.read<LeaveCubit>().state;

                  final start = state.startDate.value;
                  final end = state.endDate.value;

                  DateTime? startDate;
                  DateTime? endDate;
                  if (!start.isNullOrEmpty) startDate = DateTime.parse(start);
                  if (!end.isNullOrEmpty) endDate = DateTime.parse(end);

                  if (startDate != null) {
                    tempRange = PickerDateRange(startDate, endDate ?? startDate);
                  } else {
                    tempRange = null;
                  }

                  final isDark = context.colorScheme.brightness == Brightness.dark;
                  final Color actionButtonColor = isDark ? Colors.white : context.colorScheme.onPrimaryContainer;
                  final buttonTextStyle = TextStyle(
                    color: actionButtonColor,
                    fontWeight: FontWeight.w600,
                    fontSize: 14,
                  );
                  final leaveCubit = context.read<LeaveCubit>();
                  final weekOffDays = leaveCubit.weekOffDays;

                  showDialog<void>(
                    context: context,
                    builder: (dialogContext) {
                      final maxDialogHeight = MediaQuery.sizeOf(dialogContext).height * 0.85;

                      return StatefulBuilder(
                        builder: (dialogContext, setDialogState) {
                          final summary = _leaveBalanceSummary(leaveCubit.state, localizations, weekOffDays);

                          return Dialog(
                            insetPadding: const EdgeInsets.all(16),
                            clipBehavior: Clip.hardEdge,
                            backgroundColor: dialogContext.colorScheme.surface,
                            child: ConstrainedBox(
                              constraints: LayoutConstraints.modalDialog.copyWith(
                                maxHeight: maxDialogHeight < LayoutConstraints.modalDialog.maxHeight
                                    ? maxDialogHeight
                                    : LayoutConstraints.modalDialog.maxHeight,
                              ),
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  DialogHeader(title: Text(localizations.selectDate), hasCloseButton: false),
                                  Divider(
                                    color: dialogContext.colorScheme.onPrimaryContainer.applyOpacity(0.3),
                                    height: 1,
                                  ),
                                  Padding(
                                    padding: const EdgeInsets.symmetric(horizontal: Spacing.xSmall),
                                    child: SizedBox(
                                      height: 280,
                                      width: double.infinity,
                                      child: SfDateRangePicker(
                                        selectionMode: DateRangePickerSelectionMode.range,
                                        initialSelectedRange: tempRange,
                                        onSelectionChanged: (args) {
                                          _onSelectionChanged(args);
                                          setDialogState(() {});
                                        },
                                        showActionButtons: false,
                                        minDate: minDate,
                                        maxDate: maxDate,
                                        monthViewSettings: const DateRangePickerMonthViewSettings(firstDayOfWeek: 1),
                                        selectionColor: dialogContext.colorScheme.primary,
                                        todayHighlightColor: dialogContext.colorScheme.primary,
                                        backgroundColor: Colors.transparent,
                                        headerStyle: DateRangePickerHeaderStyle(
                                          backgroundColor: Colors.transparent,
                                          textStyle: TextStyle(
                                            color: dialogContext.colorScheme.onSurface,
                                            fontWeight: FontWeight.bold,
                                          ),
                                        ),
                                        monthCellStyle: DateRangePickerMonthCellStyle(
                                          textStyle: TextStyle(color: dialogContext.colorScheme.onSurface),
                                          todayTextStyle: TextStyle(
                                            color: dialogContext.colorScheme.primary,
                                            fontWeight: FontWeight.bold,
                                          ),
                                          disabledDatesTextStyle: TextStyle(
                                            color: dialogContext.colorScheme.onSurface.withValues(alpha: 0.35),
                                          ),
                                        ),
                                        yearCellStyle: DateRangePickerYearCellStyle(
                                          textStyle: TextStyle(color: dialogContext.colorScheme.onSurface),
                                          todayTextStyle: TextStyle(
                                            color: dialogContext.colorScheme.primary,
                                            fontWeight: FontWeight.bold,
                                          ),
                                          disabledDatesTextStyle: TextStyle(
                                            color: dialogContext.colorScheme.onSurface.withValues(alpha: 0.35),
                                          ),
                                        ),
                                        selectionTextStyle: TextStyle(color: dialogContext.colorScheme.onPrimary),
                                        rangeTextStyle: TextStyle(
                                          color: isDark ? Colors.white : dialogContext.colorScheme.primary,
                                        ),
                                        startRangeSelectionColor: dialogContext.colorScheme.primary,
                                        endRangeSelectionColor: dialogContext.colorScheme.primary,
                                        rangeSelectionColor: dialogContext.colorScheme.primary.withValues(alpha: 0.12),
                                      ),
                                    ),
                                  ),
                                  if (summary != null)
                                    Padding(
                                      padding: const EdgeInsets.fromLTRB(
                                        Spacing.normal,
                                        Spacing.xSmall,
                                        Spacing.normal,
                                        Spacing.xSmall,
                                      ),
                                      child: Container(
                                        width: double.infinity,
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: Spacing.medium,
                                          vertical: Spacing.small,
                                        ),
                                        decoration: BoxDecoration(
                                          color: dialogContext.colorScheme.surfaceContainerHigh,
                                          borderRadius: ShapeBorderRadius.small,
                                        ),
                                        child: Row(
                                          children: [
                                            Icon(
                                              Icons.info_outline,
                                              size: 16,
                                              color: dialogContext.colorScheme.primary,
                                            ),
                                            const Gap(Spacing.xSmall),
                                            Expanded(
                                              child: Text(
                                                summary,
                                                style: dialogContext.textTheme.bodySmall?.copyWith(
                                                  color: dialogContext.colorScheme.onSurfaceVariant,
                                                  fontWeight: FontWeight.w600,
                                                ),
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                  if (tempRange?.startDate != null)
                                    Builder(
                                      builder: (context) {
                                        final start = tempRange!.startDate!;
                                        final end = tempRange!.endDate ?? start;
                                        final showNonWorkingNote =
                                            calculateDaysBetween(
                                                  start.toString(),
                                                  end.toString(),
                                                  weekOffDays: weekOffDays,
                                                ) ==
                                                0 &&
                                            hasOnlyNonWorkingDaysInRange(
                                              start: start.toString(),
                                              end: end.toString(),
                                              weekOffDays: weekOffDays,
                                            );

                                        if (!showNonWorkingNote) return const SizedBox.shrink();

                                        return Padding(
                                          padding: const EdgeInsets.fromLTRB(
                                            Spacing.normal,
                                            Spacing.xSmall,
                                            Spacing.normal,
                                            Spacing.xSmall,
                                          ),
                                          child: _NonWorkingDaysNote(
                                            message: localizations.leaveRequestIncludesNonWorkingDays,
                                          ),
                                        );
                                      },
                                    ),
                                  Padding(
                                    padding: const EdgeInsets.fromLTRB(
                                      Spacing.normal,
                                      0,
                                      Spacing.normal,
                                      Spacing.small,
                                    ),
                                    child: Row(
                                      mainAxisAlignment: MainAxisAlignment.end,
                                      children: [
                                        TextButton(
                                          onPressed: () => dialogContext.pop(),
                                          child: Text(dialogContext.localizations.cancel, style: buttonTextStyle),
                                        ),
                                        const Gap(Spacing.normal),
                                        TextButton(
                                          onPressed: () {
                                            if (tempRange != null) {
                                              _handleSubmit(tempRange!);
                                            } else {
                                              dialogContext.pop();
                                            }
                                          },
                                          child: Text(dialogContext.localizations.ok, style: buttonTextStyle),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      );
                    },
                  );
                },
          borderRadius: ShapeBorderRadius.medium,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: 16),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        localizations.startDate,
                        style: textTheme.labelMedium?.copyWith(
                          color: colorScheme.onSurfaceVariant,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      const Gap(4),
                      BlocSelector<LeaveCubit, LeaveState, ExtraInput?>(
                        selector: (state) => state.startDate,
                        builder: (context, startDate) {
                          return Text(
                            _formatDate(startDate!.value) ?? '--',
                            style: textTheme.titleLarge?.copyWith(
                              fontWeight: FontWeight.w800,
                              color: colorScheme.onPrimaryContainer,
                            ),
                          );
                        },
                      ),
                    ],
                  ),
                ),
                BlocSelector<
                  LeaveCubit,
                  LeaveState,
                  ({ExtraInput? startDate, ExtraInput? endDate, double? leaveDaysCount})
                >(
                  selector: (state) =>
                      (startDate: state.startDate, endDate: state.endDate, leaveDaysCount: state.leaveDaysCount),
                  builder: (context, state) {
                    final hasDates =
                        state.startDate?.value.isNotEmpty == true && state.endDate?.value.isNotEmpty == true;
                    return Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: hasDates
                            ? colorScheme.primary.applyOpacity(0.08)
                            : colorScheme.surfaceContainerHighest.applyOpacity(0.4),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: hasDates
                              ? colorScheme.primary.applyOpacity(0.12)
                              : colorScheme.outline.applyOpacity(0.1),
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            Icons.calendar_today_rounded,
                            size: 14,
                            color: colorScheme.onPrimaryContainer,
                          ),
                          if (hasDates) ...[
                            const Gap(6),
                            Text(
                              '${(state.leaveDaysCount ?? 0.0) % 1 == 0 ? (state.leaveDaysCount ?? 0.0).toInt() : state.leaveDaysCount} ${(state.leaveDaysCount ?? 0.0) == 1 ? localizations.day : localizations.days}',
                              style: textTheme.labelMedium?.copyWith(
                                color: colorScheme.onPrimaryContainer,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ],
                        ],
                      ),
                    );
                  },
                ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text(
                        localizations.endDate,
                        style: textTheme.labelMedium?.copyWith(
                          color: colorScheme.onSurfaceVariant,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      const Gap(4),
                      BlocSelector<LeaveCubit, LeaveState, ExtraInput?>(
                        selector: (state) => state.endDate,
                        builder: (context, endDate) {
                          return Text(
                            _formatDate(endDate!.value) ?? '--',
                            style: textTheme.titleLarge?.copyWith(
                              fontWeight: FontWeight.w800,
                              color: colorScheme.onPrimaryContainer,
                            ),
                          );
                        },
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

String? siteSupervisorScheduleWarning({
  required bool showWarnings,
  required bool isEdit,
  required bool schedulesLoaded,
  required List<ScheduleResponseData> schedules,
  required String? startValue,
  required String? endValue,
  required List<int> weekOffDays,
  required String timezone,
  required AppLocalizations localizations,
}) {
  final conflict = leaveScheduleConflict(
    showWarnings: showWarnings,
    isEdit: isEdit,
    schedulesLoaded: schedulesLoaded,
    schedules: schedules,
    startValue: startValue,
    endValue: endValue,
    weekOffDays: weekOffDays,
    timezone: timezone,
  );
  if (conflict == null) return null;

  final dates = conflict.workingDays.map(_formatLeaveWarningDate).join(', ');
  if (conflict.noActiveSchedule) return localizations.noActiveScheduleForLeaveDates(dates);
  return localizations.leaveDatesNotInSchedule(dates);
}

String _formatLeaveWarningDate(DateTime date) {
  final day = date.day.toString().padLeft(2, '0');
  final month = date.month.toString().padLeft(2, '0');
  return '$day-$month-${date.year}';
}

class _NonWorkingDaysNote extends StatelessWidget {
  const _NonWorkingDaysNote({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;

    return Container(
      // width: double.infinity,
      padding: const EdgeInsets.all(Spacing.xSmall),
      decoration: BoxDecoration(
        color: colorScheme.errorContainer,
        borderRadius: ShapeBorderRadius.medium,
        border: Border.all(color: colorScheme.error),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        mainAxisSize: .min,
        children: [
          Icon(Icons.info_outline, color: colorScheme.onErrorContainer, size: 16),
          const Gap(Spacing.xSmall),
          Flexible(
            child: Text(
              message,
              style: context.textTheme.bodySmall?.copyWith(
                color: colorScheme.onErrorContainer,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

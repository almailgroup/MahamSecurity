import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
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
import 'package:syncfusion_flutter_datepicker/datepicker.dart';

class LeaveForm extends StatefulWidget {
  const LeaveForm({super.key, this.userType});

  final UserType? userType;

  @override
  State<LeaveForm> createState() => _LeaveFormState();
}

class _LeaveFormState extends State<LeaveForm> with TickerProviderStateMixin {
  late final TextEditingController _leaveTypeController;
  late final TextEditingController _noteController;
  late final TextEditingController _guardDocumentsController;
  late final TextEditingController _guardController;

  final List<String> tabs = ['Full day', 'Custom'];

  late final FocusNode _leaveTypeFocusNode;
  late final FocusNode _noteFocusNode;
  late final FocusNode _guardDocumentsFocusNode;

  @override
  void initState() {
    super.initState();
    final cubit = context.read<LeaveCubit>();
    final state = cubit.state;

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (widget.userType == UserType.company) {
        cubit.getGuardList();
      }

      if (widget.userType == UserType.guard) {
        cubit.getAvailableLeaves();
        cubit.setGuardControllerData();
      }
    });
    _guardController = TextEditingController(text: state.guard.value);
    _leaveTypeController = TextEditingController(text: state.leaveType.value);
    _noteController = TextEditingController(text: state.note.value);
    _guardDocumentsController = TextEditingController();

    _leaveTypeFocusNode = FocusNode();
    _noteFocusNode = FocusNode();
    _guardDocumentsFocusNode = FocusNode();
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
          Column(
            spacing: Spacing.normal,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (widget.userType == UserType.company) ...[
                // InputFieldDecoration(
                //   labelText: localizations.guard,
                //   child: BlocSelector<LeaveCubit, LeaveState, ({ExtraInput guard, List<GuardResponseData> guardList})>(
                //     selector: (state) => (guard: state.guard, guardList: state.guardList),
                //     builder: (context, value) {
                //       final guard = value.guard;
                //       final guardList =
                //           value.guardList
                //               .where((e) => e.isActive == ActiveStatus.active.value)
                //               .map((e) => e.name ?? '')
                //               .toList();
                //       return CustomDropDown(
                //         key: ValueKey(guardList),
                //         items: guardList,
                //         noDataText: localizations.noGuardAvailable,
                //         value: guard.value,
                //         onChanged: (value) {
                //           context.read<LeaveCubit>().onGuardChanged(value ?? '');
                //           if (_leaveTypeController.text.isNotEmpty) {
                //             _leaveTypeController.clear();
                //           }
                //         },
                //         hintText: localizations.selectGuard,
                //       );
                //     },
                //   ),
                // ),
                BlocSelector<LeaveCubit, LeaveState, ({ExtraInput guard, List<GuardResponseData> guardList})>(
                  selector: (state) => (guard: state.guard, guardList: state.guardList),
                  builder: (context, value) {
                    final guardValue = value.guard;
                    final guardList = value.guardList;
                    final items = guardList.map((e) => e.name ?? '').toList();
                    return InputFieldDecoration(
                      labelText: localizations.guard,
                      child: CommonTextField(
                        controller: _guardController,
                        readOnly: true,
                        hintText: localizations.selectGuard,
                        onTap: () async {
                          context
                              .push(
                                '${context.currentPath}/common-list',
                                extra: CommonListArgs(data: items, title: 'Guard List', selectedItem: guardValue.value),
                              )
                              .then((value) async {
                                if (value != null) {
                                  if (context.mounted) {
                                    context.read<LeaveCubit>().onGuardChanged(value.toString());
                                    _guardController.text = value.toString();
                                  }
                                }
                              });
                        },

                        textInputAction: TextInputAction.next,
                        onChanged: (value) => context.read<LeaveCubit>().onGuardChanged(value),
                      ),
                    );
                  },
                ),
              ],
              DateRangeCard(leaveTypeController: _leaveTypeController),
              InputFieldDecoration(
                labelText: localizations.leaveTypeTitle,
                child: BlocSelector<LeaveCubit, LeaveState, ExtraInput>(
                  selector: (state) => state.leaveType,
                  builder: (context, leaveInput) {
                    return CommonTextField(
                      controller: _leaveTypeController,
                      focusNode: _leaveTypeFocusNode,
                      hintText: localizations.selectLeaveType,
                      textInputAction: TextInputAction.next,
                      readOnly: true,
                      onTap: _showLeaveTypeDialog,
                      onChanged: (value) => context.read<LeaveCubit>().onLeaveTypeChanged(value),
                      errorText: leaveInput.getErrorMessage(context),
                      suffixIcon: SvgImageFromAsset(SvgIcons.arrowDown, color: context.colorScheme.onSurface),
                    );
                  },
                ),
              ),
              BlocSelector<LeaveCubit, LeaveState, ({int selectedIndex, ExtraInput? startDate, ExtraInput? endDate})>(
                selector:
                    (state) => (selectedIndex: state.selectedIndex, startDate: state.startDate, endDate: state.endDate),
                builder: (context, data) {
                  final startDate = data.startDate?.value;
                  final endDate = data.endDate?.value;
                  final selectedIndex = data.selectedIndex;

                  if (startDate.isNullOrEmpty || endDate.isNullOrEmpty) return const SizedBox();

                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Column(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(4),
                            decoration: BoxDecoration(
                              color: Colors.grey.shade200,
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Row(
                              children: List.generate(tabs.length, (index) {
                                final isSelected = index == selectedIndex;
                                return Expanded(
                                  child: GestureDetector(
                                    onTap: () {
                                      final cubit = context.read<LeaveCubit>();
                                      cubit.onSelectedIndexChanged(index);
                                    },
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(vertical: 12),
                                      decoration: BoxDecoration(
                                        color: isSelected ? Colors.white : Colors.transparent,
                                        borderRadius: ShapeBorderRadius.small,
                                        boxShadow:
                                            isSelected
                                                ? [
                                                  BoxShadow(
                                                    color: Colors.black.applyOpacity(0.05),
                                                    offset: const Offset(0, 1),
                                                    blurRadius: 4,
                                                  ),
                                                ]
                                                : [],
                                      ),
                                      alignment: Alignment.center,
                                      child: Text(
                                        tabs[index],
                                        style: TextStyle(
                                          fontWeight: FontWeight.w500,
                                          color: isSelected ? Colors.black : Colors.grey.shade600,
                                        ),
                                      ),
                                    ),
                                  ),
                                );
                              }),
                            ),
                          ),
                          const Gap(Spacing.small),
                          if (selectedIndex == 1) _CustomView(leaveTypeController: _leaveTypeController),
                        ],
                      ),
                      const Gap(Spacing.medium),
                      BlocSelector<LeaveCubit, LeaveState, double>(
                        selector: (state) => state.leaveDaysCount,
                        builder: (context, leaveDaysCount) {
                          return Row(
                            children: [
                              Icon(Icons.history, color: context.colorScheme.primary),
                              const SizedBox(width: Spacing.xSmall),
                              LinkText(
                                spans: [
                                  TextSpan(
                                    text: localizations.youAreRequestingFor,
                                    style: TextStyle(color: context.colorScheme.onSurface),
                                  ),
                                  TextSpan(
                                    text: ' $leaveDaysCount day${leaveDaysCount > 1 ? 's' : ''} ',
                                    style: TextStyle(color: context.colorScheme.onSurface, fontWeight: FontWeight.bold),
                                  ),
                                  TextSpan(
                                    text: localizations.leave,
                                    style: TextStyle(color: context.colorScheme.onSurface),
                                  ),
                                ],
                              ),
                            ],
                          );
                        },
                      ),
                    ],
                  );
                },
              ),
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
                      onChanged: (value) => context.read<LeaveCubit>().onNoteChanged(value),
                      errorText: noteInput.getErrorMessage(context),
                      maxLines: 5,
                    );
                  },
                ),
              ),
              BlocSelector<
                LeaveCubit,
                LeaveState,
                ({List<dynamic> filePathList, List<DocumentResponseModel> leaveDocuments})
              >(
                selector: (state) => (filePathList: state.selectImageList, leaveDocuments: state.leaveDocuments),
                builder: (context, stateData) {
                  final filePathList = stateData.filePathList;
                  return InputFieldDecoration(
                    labelText: localizations.leaveDocuments,
                    child:
                        filePathList.isNotEmpty
                            ? BuildFileGrid(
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
                                      maxFilesCount: 6 - filePathList.length,
                                      maxFileSizeMb: 30,
                                    );
                                    if (context.mounted) {
                                      context.read<LeaveCubit>().addToFiles(files);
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
                                SvgIcons.imageUpload,
                                color: context.colorScheme.onSurfaceVariant,
                                height: 20,
                                width: 20,
                              ),
                              onTap: () async {
                                storagePermission(context, () async {
                                  List<dynamic>? files = await pickFiles(
                                    context: context,
                                    allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp'],
                                    allowMultiple: true,
                                    maxFilesCount: 6,
                                    maxFileSizeMb: 30,
                                  );
                                  if (context.mounted && (files).isNotEmpty) {
                                    context.read<LeaveCubit>().addToFiles(files);
                                  }
                                });
                              },
                              textInputAction: TextInputAction.done,
                              // onChanged: (value) => context.read<LeaveCubit>().onNotesChanged(value),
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
    final leaveData = context.read<LeaveCubit>().state.leaveTypeData;
    final cubit = context.read<LeaveCubit>();
    final state = cubit.state;

    final leaveOptions = [
      LeaveRequestType.unpaid.name,
      LeaveRequestType.paid.name,
      LeaveRequestType.compOff.name,
      LeaveRequestType.floater.name,
    ];

    final leaveTypeToRemaining = {
      LeaveRequestType.paid.name: leaveData?.remaining?.annualPaidLeave?.toRound ?? '0',
      LeaveRequestType.compOff.name: leaveData?.remaining?.annualCompOffsLeave?.toString() ?? '0',
      LeaveRequestType.floater.name: leaveData?.remaining?.annualFloaterLeave?.toString() ?? '0',
      LeaveRequestType.unpaid.name: '∞',
    };

    showDialog<String>(
      context: context,
      builder: (value) {
        final localizations = context.localizations;

        return CommonAlertDialog(
          title: localizations.selectLeaveType,
          customContent: Column(
            spacing: Spacing.small,
            mainAxisSize: MainAxisSize.min,
            children: [
              const Gap(Spacing.small),
              ...leaveOptions.map((option) {
                final isUnpaid = option == LeaveRequestType.unpaid.name;
                final trailingText = (leaveTypeToRemaining[option] ?? '0').toString();
                final availableLeaves = double.tryParse(trailingText) ?? 0.0;

                final isSelectable =
                    isUnpaid || (availableLeaves >= state.leaveDaysCount && state.leaveDaysCount > 0.0);

                return AbsorbPointer(
                  absorbing: !isSelectable,
                  child: Opacity(
                    opacity: isSelectable ? 1.0 : 0.5,
                    child: GestureDetector(
                      onTap: () {
                        if (isSelectable) {
                          _leaveTypeController.text = option;
                          context.read<LeaveCubit>().onLeaveTypeChanged(option);
                          context.pop();
                          FocusScope.of(context).requestFocus(_noteFocusNode);
                        }
                      },
                      child: CommonCard(
                        padding: PaddingValue.small,
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [Text(option), Text(trailingText)],
                        ),
                      ),
                    ),
                  ),
                );
              }),
            ],
          ),
        );
      },
    );
  }
}

class _CustomView extends StatefulWidget {
  const _CustomView({required this.leaveTypeController});

  final TextEditingController leaveTypeController;

  @override
  State<_CustomView> createState() => _CustomViewState();
}

class _CustomViewState extends State<_CustomView> {
  final List<String> halfLeavesList = [LeaveOptions.firstHalf.title, LeaveOptions.secondHalf.title];

  @override
  Widget build(BuildContext context) {
    return BlocSelector<
      LeaveCubit,
      LeaveState,
      ({ExtraInput? startDate, ExtraInput? endDate, Map<DateTime, String> dailyDurations})
    >(
      selector: (state) => (startDate: state.startDate, endDate: state.endDate, dailyDurations: state.dailyDurations),
      builder: (context, data) {
        final startDate = data.startDate?.value;
        final endDate = data.endDate?.value;
        final dailyDurations = data.dailyDurations;
        final durationOptions = [
          LeaveOptions.fullDay.title,
          LeaveOptions.firstHalf.title,
          LeaveOptions.secondHalf.title,
        ];

        if (startDate == null || endDate == null) {
          return const SizedBox.shrink();
        }

        return Column(
          spacing: Spacing.small,
          children:
              dailyDurations.entries.map((entry) {
                final date = entry.key;
                final selected = entry.value;
                return Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Flexible(
                      child: Padding(
                        padding: const EdgeInsets.only(top: Spacing.normal),
                        child: Text(DateFormat('dd MMM yyyy').format(date)),
                      ),
                    ),
                    Flexible(
                      child: CustomDropDown(
                        items: durationOptions,
                        value: selected,
                        onChanged: (value) {
                          context.read<LeaveCubit>().updateDailyDuration(
                            date,
                            value!,
                            leaveTypeController: widget.leaveTypeController,
                          );
                        },
                        hintText: LeaveOptions.fullDay.title,
                      ),
                    ),
                  ],
                );
              }).toList(),
        );
      },
    );
  }
}

class DateRangeCard extends StatefulWidget {
  const DateRangeCard({super.key, required this.leaveTypeController});

  final TextEditingController leaveTypeController;

  @override
  State<DateRangeCard> createState() => _DateRangeCardState();
}

class _DateRangeCardState extends State<DateRangeCard> {
  DateTime? tempDate;

  void _onSelectionChanged(DateRangePickerSelectionChangedArgs args) {
    final dynamic value = args.value;
    if (value is DateTime) {
      tempDate = value;
    }
  }

  void _handleStartDateSubmit() {
    final cubit = context.read<LeaveCubit>();
    cubit.onSelectedIndexChanged(0);
    if (tempDate != null) {
      final startDate = tempDate!;

      final end = cubit.state.endDate.value;

      if (!end.isNullOrEmpty) {
        final endDate = DateTime.parse(end);

        if (startDate.isAfter(endDate)) {
          cubit.clearEndDate();
          cubit.setStartDate(startDate, leaveTypeController: widget.leaveTypeController);
          return context.pop();
        }

        final days = calculateDaysBetween(startDate.toString(), cubit.state.endDate.value);
        cubit.setLeaveDaysCount(days.toDouble());
      }

      cubit.setStartDate(startDate, leaveTypeController: widget.leaveTypeController);
      context.pop();
    }
  }

  void _handleEndDateSubmit() {
    final cubit = context.read<LeaveCubit>();
    cubit.onSelectedIndexChanged(0);
    if (tempDate != null) {
      final start = cubit.state.startDate.value;
      final endDate = tempDate!;

      final startDate = DateTime.parse(start);
      if (endDate.isBefore(startDate)) {
        showErrorMessage(context: context, content: context.localizations.endDateCannotBeEarlierThanStartDate);
        return context.pop();
      }

      final days = calculateDaysBetween(start, endDate.toString());
      cubit.setEndDate(endDate, days.toDouble(), leaveTypeController: widget.leaveTypeController);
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

    return DateFormat('dd MMM').format(parsedDate.toLocal());
  }

  @override
  Widget build(BuildContext context) {
    final Color borderColor = Colors.grey.applyOpacity(0.3);
    final Color dateColor = context.colorScheme.onPrimary;
    final localizations = context.localizations;

    return Container(
      decoration: BoxDecoration(
        color: context.colorScheme.primary,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: borderColor),
      ),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
      child: Stack(
        alignment: Alignment.center,
        children: [
          Row(
            children: [
              Expanded(
                child: InkWell(
                  onTap: () {
                    showDialog<void>(
                      context: context,
                      builder: (context) {
                        return CommonAlertDialog(
                          title: localizations.selectDate,
                          customContent: SfDateRangePicker(
                            selectionMode: DateRangePickerSelectionMode.single,
                            onSelectionChanged: _onSelectionChanged,
                            onSubmit: (_) => _handleStartDateSubmit(),
                            onCancel: () => context.pop(),
                            showActionButtons: true,
                            minDate: DateTime.now(),
                            maxDate: DateTime.now().add(const Duration(days: 30)),
                            monthViewSettings: const DateRangePickerMonthViewSettings(firstDayOfWeek: 1),
                            selectionColor: context.colorScheme.primary,
                            todayHighlightColor: context.colorScheme.primary,
                            backgroundColor: context.colorScheme.onPrimary,
                            headerStyle: DateRangePickerHeaderStyle(backgroundColor: context.colorScheme.onPrimary),
                          ),
                        );
                      },
                    );
                  },
                  child: Container(
                    color: Colors.transparent,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      spacing: Spacing.xSmall,
                      children: [
                        Text(localizations.startDate, style: TextStyle(color: dateColor, fontSize: 16)),

                        BlocSelector<LeaveCubit, LeaveState, ExtraInput?>(
                          selector: (state) => state.startDate,
                          builder: (context, startDate) {
                            return Text(
                              _formatDate(startDate!.value) ?? '--',
                              style: TextStyle(color: dateColor, fontSize: 18, fontWeight: FontWeight.bold),
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              Expanded(
                child: InkWell(
                  onTap: () {
                    final startDate = context.read<LeaveCubit>().state.startDate.value;
                    if (startDate.isNullOrEmpty) {
                      showErrorMessage(context: context, content: localizations.pleaseSelectStartDateFirst);
                      return;
                    }

                    showDialog<void>(
                      context: context,
                      builder: (context) {
                        return CommonAlertDialog(
                          title: localizations.selectDate,
                          customContent: SfDateRangePicker(
                            initialSelectedDate: DateTime.now(),
                            initialDisplayDate: DateTime.now(),
                            selectionMode: DateRangePickerSelectionMode.single,
                            onSelectionChanged: _onSelectionChanged,
                            onSubmit: (_) => _handleEndDateSubmit(),
                            onCancel: () => context.pop(),
                            showActionButtons: true,
                            minDate: DateTime.now(),
                            maxDate: DateTime.now().add(const Duration(days: 30)),
                            monthViewSettings: const DateRangePickerMonthViewSettings(firstDayOfWeek: 1),
                            selectionColor: context.colorScheme.primary,
                            todayHighlightColor: context.colorScheme.primary,
                            backgroundColor: context.colorScheme.onPrimary,
                            headerStyle: DateRangePickerHeaderStyle(backgroundColor: context.colorScheme.onPrimary),
                          ),
                        );
                      },
                    );
                  },
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text(localizations.endDate, style: TextStyle(color: dateColor, fontSize: 16)),
                      const SizedBox(height: 4),
                      BlocSelector<LeaveCubit, LeaveState, ExtraInput?>(
                        selector: (state) => state.endDate,
                        builder: (context, endDate) {
                          return Text(
                            _formatDate(endDate!.value) ?? '--',
                            style: TextStyle(color: dateColor, fontSize: 18, fontWeight: FontWeight.bold),
                          );
                        },
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
          BlocSelector<LeaveCubit, LeaveState, ({ExtraInput? startDate, ExtraInput? endDate, double? leaveDaysCount})>(
            selector:
                (state) => (startDate: state.startDate, endDate: state.endDate, leaveDaysCount: state.leaveDaysCount),
            builder: (context, state) {
              if (state.startDate != null && state.endDate != null) {
                return Positioned(
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                    decoration: BoxDecoration(
                      border: Border.all(color: dateColor),
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: Text(
                      '${state.leaveDaysCount} day${(state.leaveDaysCount ?? 0) > 1 ? 's' : ''}',
                      style: TextStyle(color: dateColor, fontSize: 14),
                    ),
                  ),
                );
              } else {
                return const SizedBox.shrink();
              }
            },
          ),
        ],
      ),
    );
  }
}

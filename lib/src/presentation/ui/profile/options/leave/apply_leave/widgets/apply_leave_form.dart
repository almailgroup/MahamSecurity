import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/apply_leave/logic/apply_leave_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/apply_leave/logic/apply_leave_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/apply_leave/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/log.dart';
import 'package:syncfusion_flutter_datepicker/datepicker.dart';

class LeaveForm extends StatefulWidget {
  const LeaveForm({super.key});

  @override
  State<LeaveForm> createState() => _LeaveFormState();
}

class _LeaveFormState extends State<LeaveForm> with TickerProviderStateMixin {
  late final TextEditingController _leaveTypeController;
  late final TextEditingController _noteController;
  late final TextEditingController _guardDocumentsController;

  final List<String> tabs = ['Full day', 'Custom'];

  late final FocusNode _leaveTypeFocusNode;
  late final FocusNode _noteFocusNode;
  late final FocusNode _guardDocumentsFocusNode;

  @override
  void initState() {
    super.initState();
    final state = context.read<LeaveCubit>().state;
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
              const DateRangeCard(),
              InputFieldDecoration(
                labelText: 'Leave Type',
                child: BlocSelector<LeaveCubit, LeaveState, ExtraInput>(
                  selector: (state) => state.leaveType,
                  builder: (context, leaveInput) {
                    return CommonTextField(
                      controller: _leaveTypeController,
                      focusNode: _leaveTypeFocusNode,
                      hintText: 'Select leave type',
                      textInputAction: TextInputAction.next,
                      readOnly: true,
                      onTap: _showLeaveTypeDialog,
                      onChanged: (value) => context.read<LeaveCubit>().onLeaveTypeChanged(value),
                      errorText: leaveInput.displayError?.getErrorMessage(context),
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
                  Log.debug('Start Date $startDate $endDate');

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
                                        borderRadius: BorderRadius.circular(8),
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
                          if (selectedIndex == 1) const _CustomView(),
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
                                    text: 'You are requesting for ',
                                    style: TextStyle(color: context.colorScheme.onSurface),
                                  ),
                                  TextSpan(
                                    text: '$leaveDaysCount day${leaveDaysCount > 1 ? 's' : ''}',
                                    style: TextStyle(color: context.colorScheme.onSurface, fontWeight: FontWeight.bold),
                                  ),
                                  TextSpan(text: ' leave', style: TextStyle(color: context.colorScheme.onSurface)),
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
                labelText: 'Note to approver',
                child: BlocSelector<LeaveCubit, LeaveState, ExtraInput>(
                  selector: (state) => state.note,
                  builder: (context, noteInput) {
                    return CommonTextField(
                      controller: _noteController,
                      focusNode: _noteFocusNode,
                      hintText: 'Ex: Need to attend a family function',
                      textInputAction: TextInputAction.done,
                      onChanged: (value) => context.read<LeaveCubit>().onNoteChanged(value),
                      errorText: noteInput.displayError?.getErrorMessage(context),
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
    final leaveOptions = ['Unpaid Leave', 'Sick Leave', 'Casual Leave', 'Earned Leave', 'Maternity Leave'];

    showDialog<String>(
      context: context,
      builder: (value) {
        return CommonAlertDialog(
          title: 'Select Leave Type',
          customContent: Column(
            spacing: Spacing.small,
            mainAxisSize: MainAxisSize.min,
            children: [
              const Gap(Spacing.small),
              ...leaveOptions.map((option) {
                final isUnpaid = option == 'Unpaid Leave';
                final trailingText = isUnpaid ? '∞' : '0';

                return AbsorbPointer(
                  absorbing: !isUnpaid, // Only allow tap if it's Unpaid Leave
                  child: Opacity(
                    opacity: isUnpaid ? 1.0 : 0.5, // Visually indicate disabled items
                    child: GestureDetector(
                      onTap: () {
                        if (isUnpaid) {
                          _leaveTypeController.text = option;
                          context.read<LeaveCubit>().onLeaveTypeChanged(option);
                          context.pop();
                          FocusScope.of(context).requestFocus(_noteFocusNode); // move to next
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
  const _CustomView();

  @override
  State<_CustomView> createState() => _CustomViewState();
}

class _CustomViewState extends State<_CustomView> {
  final List<String> halfLeavesList = [HalfLeaveOption.firstHalf.title, HalfLeaveOption.secondHalf.title];

  @override
  Widget build(BuildContext context) {
    return BlocSelector<
      LeaveCubit,
      LeaveState,
      ({ExtraInput? startDate, ExtraInput? endDate, String fromCustomHalfDay, String toCustomHalfDay})
    >(
      selector:
          (state) => (
            startDate: state.startDate,
            endDate: state.endDate,
            fromCustomHalfDay: state.fromCustomHalfDay,
            toCustomHalfDay: state.toCustomHalfDay,
          ),
      builder: (context, data) {
        final startDate = data.startDate?.value;
        final endDate = data.endDate?.value;

        if (startDate == null || endDate == null) {
          return const SizedBox.shrink();
        }

        final difference = calculateDaysBetween(startDate, endDate);

        if (difference == 1) {
          return InputFieldDecoration(
            labelText: 'On ${DateFormat('dd MMM, yyyy').format(DateTime.parse(startDate))}',
            child: CustomDropDown(
              items: halfLeavesList,
              value: data.fromCustomHalfDay,
              onChanged: (value) {
                // handle single half-day selection
                // context.read<LeaveCubit>().onFromHalfDayChanged(value ?? '');
              },
              hintText: HalfLeaveOption.firstHalf.title,
            ),
          );
        }

        return Row(
          spacing: Spacing.small,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Flexible(
              child: InputFieldDecoration(
                labelText: 'From ${DateFormat('dd MMM, yyyy').format(DateTime.parse(startDate))}',
                child: CustomDropDown(
                  items: halfLeavesList,
                  value: data.fromCustomHalfDay,
                  onChanged: (value) {
                    context.read<LeaveCubit>().onFromHalfDayChanged(value ?? '');
                  },
                  hintText: HalfLeaveOption.firstHalf.title,
                ),
              ),
            ),
            Flexible(
              child: InputFieldDecoration(
                labelText: 'To ${DateFormat('dd MMM, yyyy').format(DateTime.parse(endDate))}',
                child: CustomDropDown(
                  items: halfLeavesList,
                  value: data.toCustomHalfDay,
                  onChanged: (value) {
                    context.read<LeaveCubit>().onToHalfDayChanged(value ?? '');
                  },
                  hintText: HalfLeaveOption.secondHalf.title,
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}

class DateRangeCard extends StatefulWidget {
  const DateRangeCard({super.key});

  @override
  State<DateRangeCard> createState() => _DateRangeCardState();
}

class _DateRangeCardState extends State<DateRangeCard> {
  PickerDateRange? tempRange;

  void _onSelectionChanged(DateRangePickerSelectionChangedArgs args) {
    final dynamic value = args.value;
    if (value is PickerDateRange) {
      tempRange = value;
    } else {
      Log.debug('Unexpected value type: ${value.runtimeType}');
    }
  }

  void _handleStartDateSubmit() {
    final cubit = context.read<LeaveCubit>();
    cubit.onSelectedIndexChanged(0);
    if (tempRange != null && tempRange!.startDate != null) {
      final startDate = tempRange!.startDate!;

      final end = cubit.state.endDate.value;
      if (!end.isNullOrEmpty) {
        final endDate = DateTime.parse(end);

        if (startDate.isAfter(endDate)) {
          showErrorMessage(context: context, content: 'Start date cannot be after end date');
          return context.pop();
        }
        final days = calculateDaysBetween(startDate.toString(), cubit.state.endDate.value);
        cubit.setLeaveDaysCount(days.toDouble());
      }

      cubit.setStartDate(startDate);
      context.pop();
    }
  }

  void _handleEndDateSubmit() {
    final cubit = context.read<LeaveCubit>();
    cubit.onSelectedIndexChanged(0);
    if (tempRange != null) {
      final start = cubit.state.startDate.value;
      final end = tempRange!.endDate ?? tempRange!.startDate;

      final startDate = DateTime.parse(start);
      if (end != null && end.isBefore(startDate)) {
        showErrorMessage(context: context, content: 'End date cannot be earlier than Start date');
        return context.pop();
      }

      final days = calculateDaysBetween(start, end.toString());
      cubit.setEndDate(end!, days.toDouble());
      context.pop();
    }
  }

  String? _formatDate(dynamic date) {
    Log.debug('Format Date >>>>. $date');

    if (date == null) return null;

    DateTime? parsedDate;

    if (date is DateTime) {
      parsedDate = date;
    } else if (date is String) {
      try {
        parsedDate = DateTime.parse(date);
        Log.debug('Parsed Date >>>>. $parsedDate');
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
                child: GestureDetector(
                  onTap: () {
                    showDialog<void>(
                      context: context,
                      builder: (context) {
                        return CommonAlertDialog(
                          title: 'Select Date',
                          customContent: SfDateRangePicker(
                            selectionMode: DateRangePickerSelectionMode.range,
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
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Start Date', style: TextStyle(color: dateColor, fontSize: 16)),
                      const SizedBox(height: 4),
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
              Expanded(
                child: GestureDetector(
                  onTap: () {
                    final startDate = context.read<LeaveCubit>().state.startDate.value;
                    if (startDate.isNullOrEmpty) {
                      ScaffoldMessenger.of(
                        context,
                      ).showSnackBar(const SnackBar(content: Text('Please select Start Date first')));
                      return;
                    }
                    final cubit = context.read<LeaveCubit>();

                    final startDateString = cubit.state.startDate.value;
                    final endDateString = cubit.state.endDate.value;

                    final selectStartDate = DateTime.parse(startDateString);
                    final endDate = endDateString.isNotEmpty ? DateTime.parse(endDateString) : null;
                    showDialog<void>(
                      context: context,
                      builder: (context) {
                        return CommonAlertDialog(
                          title: 'Select Date',
                          customContent: SfDateRangePicker(
                            selectionMode: DateRangePickerSelectionMode.range,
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
                            initialSelectedRange: PickerDateRange(selectStartDate, endDate ?? selectStartDate),
                          ),
                        );
                      },
                    );
                  },
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text('End Date', style: TextStyle(color: dateColor, fontSize: 16)),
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

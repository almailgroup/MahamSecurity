import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_entry/logic/visitor_entry_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_entry/logic/visitor_entry_state.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/input_formatters.dart';

class VisitorEntryForm extends StatefulWidget {
  const VisitorEntryForm({super.key});

  @override
  State<VisitorEntryForm> createState() => _VisitorEntryFormState();
}

class _VisitorEntryFormState extends State<VisitorEntryForm> {
  late final TextEditingController _firstNameController;
  late final TextEditingController checkInDateController;
  late final TextEditingController checkInTimeController;
  late final TextEditingController checkOutDateController;
  late final TextEditingController checkOutTimeController;
  late final MobileNumberController _mobileNumberController;
  late final TextEditingController _purposeController;
  late final TextEditingController _vehicleNumberController;
  late final TextEditingController _civilIdController;
  late final TextEditingController _passportNumberController;
  late final TextEditingController _notesController;

  late final FocusNode _firstNameFocusNode;
  late final FocusNode _checkInFocusNode;
  late final FocusNode _checkInTimeFocusNode;
  late final FocusNode _checkOutFocusNode;
  late final FocusNode _checkOutTimeFocusNode;
  late final FocusNode _mobileFocusNode;
  late final FocusNode _purposeFocusNode;
  late final FocusNode _vehicleNumberFocusNode;
  late final FocusNode _civilIdFocusNode;
  late final FocusNode _passportNumberFocusNode;
  late final FocusNode _notesFocusNode;

  @override
  void initState() {
    super.initState();
    final state = context.read<VisitorEntryCubit>().state;
    final isAdd = state.args?.moduleType == VisitorType.add.value;
    _firstNameController = TextEditingController(text: isAdd ? '' : state.firstName.value);
    checkInDateController = TextEditingController(text: isAdd ? '' : state.checkInDate.value);
    checkInTimeController = TextEditingController(text: isAdd ? '' : state.checkInTime.value);
    checkOutDateController = TextEditingController(text: isAdd ? '' : state.checkOutDate.value);
    checkOutTimeController = TextEditingController(text: isAdd ? '' : state.checkOutTime.value);
    _purposeController = TextEditingController(text: isAdd ? '' : state.purpose.value);
    _vehicleNumberController = TextEditingController(text: isAdd ? '' : state.vehicleNumber.value);
    _civilIdController = TextEditingController(text: isAdd ? '' : state.civilId.value);
    _passportNumberController = TextEditingController(text: isAdd ? '' : state.passportNumber.value);
    _notesController = TextEditingController(text: isAdd ? '' : state.notes.value);
    String? countryCode;
    String? mobileNumber;
    final phoneNumber = state.args?.mobile;
    int spaceIndex = phoneNumber?.indexOf(' ') ?? 0;

    if (spaceIndex != -1) {
      countryCode = phoneNumber?.substring(1, spaceIndex);
      mobileNumber = phoneNumber?.substring(spaceIndex + 1);
    }

    final country = CountryPickerHelper.getCountryByPhoneCode(countryCode ?? '');

    _mobileNumberController = MobileNumberController(
      text: !isAdd ? mobileNumber : state.mobile.value,
      isoCode: country?.iso3Code ?? '',
    );
    _firstNameFocusNode = FocusNode();
    _checkInFocusNode = FocusNode();
    _checkInTimeFocusNode = FocusNode();
    _checkOutTimeFocusNode = FocusNode();
    _checkOutFocusNode = FocusNode();
    _mobileFocusNode = FocusNode();
    _purposeFocusNode = FocusNode();
    _vehicleNumberFocusNode = FocusNode();
    _civilIdFocusNode = FocusNode();
    _passportNumberFocusNode = FocusNode();
    _notesFocusNode = FocusNode();
  }

  @override
  void dispose() {
    _firstNameController.dispose();
    checkInDateController.dispose();
    checkInTimeController.dispose();
    checkOutDateController.dispose();
    checkOutTimeController.dispose();
    _mobileNumberController.dispose();
    _purposeController.dispose();
    _vehicleNumberController.dispose();
    _civilIdController.dispose();
    _passportNumberController.dispose();
    _notesController.dispose();
    _firstNameFocusNode.dispose();
    _checkInFocusNode.dispose();
    _checkInTimeFocusNode.dispose();
    _checkOutTimeFocusNode.dispose();
    _checkOutFocusNode.dispose();
    _mobileFocusNode.dispose();
    _purposeFocusNode.dispose();
    _vehicleNumberFocusNode.dispose();
    _civilIdFocusNode.dispose();
    _passportNumberFocusNode.dispose();
    _notesFocusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();

    return AutofillGroup(
      child: Column(
        spacing: Spacing.medium,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Column(
            spacing: Spacing.normal,
            children: [
              ///name
              InputFieldDecoration(
                labelText: localizations.name,
                child: BlocSelector<VisitorEntryCubit, VisitorEntryState, UserNameInput>(
                  selector: (state) => state.firstName,
                  builder: (context, userName) {
                    return CommonTextField(
                      controller: _firstNameController,
                      focusNode: _firstNameFocusNode,
                      hintText: localizations.enterFirstName,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<VisitorEntryCubit>().onFirstNameChanged(value),
                      onEditingComplete: () => _mobileFocusNode.requestFocus(),
                      errorText: userName.displayError?.getErrorMessage(context),
                    );
                  },
                ),
              ),

              ///number
              InputFieldDecoration(
                labelText: localizations.mobileNumber,
                child: BlocSelector<VisitorEntryCubit, VisitorEntryState, MobileInput>(
                  selector: (state) => state.mobile,
                  builder: (context, mobileInput) {
                    return MobileNumberField(
                      isMobileField: true,
                      controller: _mobileNumberController,
                      mobileFocus: _mobileFocusNode,
                      keyboardType: TextInputType.number,
                      hintText: localizations.enterMobileNumber,
                      onEditingComplete: () => _checkInFocusNode.requestFocus(),
                      onFieldSubmitted: (_) => _checkInFocusNode.requestFocus(),
                      onChanged: (value) => context.read<VisitorEntryCubit>().onMobileChanged(
                        value,
                        _mobileNumberController.country.phoneDetail,
                      ),
                      errorText: mobileInput.displayError?.getErrorMessage(context),
                      inputFormatter: [FilteringTextInputFormatter.digitsOnly],
                    );
                  },
                ),
              ),

              ///check-in date
              if (context.read<VisitorEntryCubit>().state.args?.moduleType == VisitorType.edit.value) ...[
                BlocSelector<VisitorEntryCubit, VisitorEntryState, ({ExtraInput checkInDate, ExtraInput checkInTime})>(
                  selector: (state) => (checkInDate: state.checkInDate, checkInTime: state.checkInTime),
                  builder: (context, state) {
                    return IntrinsicHeight(
                      child: Row(
                        spacing: Spacing.small,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Expanded(
                            child: CommonTextField(
                              inputFieldLabel: localizations.checkIn,
                              controller: checkInDateController,
                              focusNode: _checkInFocusNode,
                              hintText: localizations.selectDate,
                              textInputAction: TextInputAction.next,
                              onChanged: (value) => context.read<VisitorEntryCubit>().onCheckInDateChanged(value),
                              onEditingComplete: () => _checkInTimeFocusNode.requestFocus(),
                              errorText: state.checkInDate.getErrorMessage(context),
                              suffixIcon: SvgImageFromAsset.square(
                                SvgIcons.icnCalendar,
                                color: context.colorScheme.onSurface,
                              ),
                              readOnly: true,
                              constraints: const BoxConstraints(minHeight: 55),
                              onTap: () async {
                                bool isChange = await onCheckInDateTimePick(
                                  checkInDateController,
                                  context,
                                  timezone,
                                  state.checkInDate.value,
                                );
                                if (!isChange) return;
                                if (context.mounted) {
                                  context.read<VisitorEntryCubit>().onCheckInTimeChanged('');
                                  context.read<VisitorEntryCubit>().onCheckOutTimeChanged('-');
                                }
                                checkOutDateController.clear();
                                checkOutTimeController.clear();
                                checkInTimeController.clear();
                              },
                            ),
                          ),
                          Expanded(
                            child: CommonTextField(
                              controller: checkInTimeController,
                              focusNode: _checkInTimeFocusNode,
                              inputFieldLabel: '',
                              hintText: localizations.selectTime,
                              textInputAction: TextInputAction.next,
                              onChanged: (value) => context.read<VisitorEntryCubit>().onCheckInTimeChanged(value),
                              onEditingComplete: () => _checkOutFocusNode.requestFocus(),
                              errorText: state.checkInTime.getErrorMessage(context),
                              suffixIcon: SvgImageFromAsset.square(
                                SvgIcons.icnShift,
                                color: context.colorScheme.onSurface,
                              ),
                              readOnly: true,
                              constraints: const BoxConstraints(minHeight: 55),
                              onTap: () async {
                                final time = await onPickTime(checkInTimeController, checkInDateController, context);
                                if (!time.isNullOrEmpty) {
                                  if (context.mounted) {
                                    context.read<VisitorEntryCubit>().onCheckInTimeChanged(time);
                                    context.read<VisitorEntryCubit>().onCheckOutDateChanged('-');
                                    context.read<VisitorEntryCubit>().onCheckOutTimeChanged('-');
                                  }
                                  checkOutDateController.clear();
                                  checkOutTimeController.clear();
                                }
                              },
                            ),
                          ),
                        ],
                      ),
                    );
                  },
                ),

                ///check-out date
                BlocSelector<
                  VisitorEntryCubit,
                  VisitorEntryState,
                  ({ExtraInput checkOutDate, ExtraInput checkInDate, ExtraInput checkOutTime})
                >(
                  selector: (state) => (
                    checkInDate: state.checkInDate,
                    checkOutDate: state.checkOutDate,
                    checkOutTime: state.checkOutTime,
                  ),
                  builder: (context, state) {
                    final l10n = context.localizations;
                    return IntrinsicHeight(
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        spacing: Spacing.small,
                        children: [
                          Expanded(
                            child: CommonTextField(
                              controller: checkOutDateController,
                              focusNode: _checkOutFocusNode,
                              inputFieldLabel: localizations.checkOut,
                              hintText: localizations.selectDate,
                              textInputAction: TextInputAction.next,
                              onChanged: (value) => context.read<VisitorEntryCubit>().onCheckOutDateChanged(value),
                              onEditingComplete: () => _checkOutTimeFocusNode.requestFocus(),
                              errorText: state.checkOutDate.getErrorMessage(context),
                              suffixIcon: SvgImageFromAsset.square(
                                SvgIcons.icnCalendar,
                                color: context.colorScheme.onSurface,
                              ),
                              readOnly: true,
                              constraints: const BoxConstraints(minHeight: 55),
                              onTap: () async {
                                if (state.checkInDate.value.isEmpty) {
                                  ScaffoldMessenger.of(
                                    context,
                                  ).showSnackBar(SnackBar(content: Text(l10n.pleaseFirstSelectCheckInDate)));
                                } else {
                                  bool isChange = await onCheckOutDateTimePick(
                                    checkOutDateController,
                                    context,
                                    timezone,
                                    state.checkInDate.value,
                                  );
                                  if (!isChange) return;
                                  if (context.mounted) {
                                    context.read<VisitorEntryCubit>().onCheckOutTimeChanged('');
                                  }
                                  checkOutTimeController.clear();
                                }
                              },
                            ),
                          ),
                          Expanded(
                            child: CommonTextField(
                              controller: checkOutTimeController,
                              focusNode: _checkOutTimeFocusNode,
                              inputFieldLabel: '',
                              hintText: localizations.selectTime,
                              textInputAction: TextInputAction.next,
                              onChanged: (value) => context.read<VisitorEntryCubit>().onCheckOutTimeChanged(value),
                              onEditingComplete: () => _purposeFocusNode.requestFocus(),
                              errorText: state.checkOutTime.getErrorMessage(context),
                              suffixIcon: SvgImageFromAsset.square(
                                SvgIcons.icnShift,
                                color: context.colorScheme.onSurface,
                              ),
                              readOnly: true,
                              constraints: const BoxConstraints(minHeight: 55),
                              onTap: () async {
                                if (checkOutDateController.text.isEmpty) {
                                  ScaffoldMessenger.of(
                                    context,
                                  ).showSnackBar(SnackBar(content: Text(localizations.pleaseFirstSelectCheckOutDate)));
                                } else {
                                  final time = await onPickTime(
                                    checkOutTimeController,
                                    checkOutDateController,
                                    context,
                                  );
                                  if (context.mounted && !time.isNullOrEmpty) {
                                    context.read<VisitorEntryCubit>().onCheckOutTimeChanged(time);
                                  }
                                }
                              },
                            ),
                          ),
                        ],
                      ),
                    );
                  },
                ),
              ],

              ///purpose
              InputFieldDecoration(
                labelText: localizations.purposeOfVisit,
                child: BlocSelector<VisitorEntryCubit, VisitorEntryState, ExtraInput>(
                  selector: (state) => state.purpose,
                  builder: (context, purposeInput) {
                    return CommonTextField(
                      controller: _purposeController,
                      focusNode: _purposeFocusNode,
                      readOnly: true,
                      hintText: localizations.pleaseSelectPurposeOfVisit,
                      onTap: () {
                        context
                            .push(
                              '${context.currentPath}/common-list',
                              extra: CommonListArgs(
                                data: VisitOfPurpose.values.map((e) => e.value ?? '').toList(),
                                title: localizations.purposeOfVisit,
                                selectedItem: purposeInput.value,
                              ),
                            )
                            .then((value) {
                              if (value != null) {
                                if (context.mounted) {
                                  context.read<VisitorEntryCubit>().onPurposeChanged(value.toString());
                                  _purposeController.text = value.toString();
                                }
                                _vehicleNumberFocusNode.requestFocus();
                              }
                            });
                      },
                      textInputAction: TextInputAction.next,
                    );
                  },
                ),
              ),

              ///vehicle number
              InputFieldDecoration(
                labelText: localizations.vehicleNumber,
                child: BlocSelector<VisitorEntryCubit, VisitorEntryState, ExtraInput>(
                  selector: (state) => state.vehicleNumber,
                  builder: (context, vehicleNumber) {
                    return CommonTextField(
                      inputFormatters: [
                        UpperCaseTextFormatter(),
                        FilteringTextInputFormatter.allow(RegExp(r'[A-Z0-9\-]')),
                      ],
                      controller: _vehicleNumberController,
                      focusNode: _vehicleNumberFocusNode,
                      hintText: localizations.egMh12ab1234,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<VisitorEntryCubit>().onVehicleNumberChanged(value),
                      onEditingComplete: () => _civilIdFocusNode.requestFocus(),
                      errorText: vehicleNumber.getErrorMessage(context),
                    );
                  },
                ),
              ),

              ///civil Id
              InputFieldDecoration(
                labelText: 'Civil Id',
                child: BlocSelector<VisitorEntryCubit, VisitorEntryState, ExtraInput>(
                  selector: (state) => state.civilId,
                  builder: (context, vehicleNumber) {
                    return CommonTextField(
                      inputFormatters: [
                        UpperCaseTextFormatter(),
                        FilteringTextInputFormatter.allow(RegExp(r'[A-Z0-9\-]')),
                      ],
                      controller: _civilIdController,
                      focusNode: _civilIdFocusNode,
                      hintText: 'e.g. 1234 5678 9012',
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<VisitorEntryCubit>().onCivilIdChanged(value),
                      onEditingComplete: () => _passportNumberFocusNode.requestFocus(),
                      errorText: vehicleNumber.getErrorMessage(context),
                    );
                  },
                ),
              ),

              ///passport
              InputFieldDecoration(
                labelText: 'Passport Number',
                child: BlocSelector<VisitorEntryCubit, VisitorEntryState, ExtraInput>(
                  selector: (state) => state.passportNumber,
                  builder: (context, passportNumber) {
                    return CommonTextField(
                      inputFormatters: [
                        UpperCaseTextFormatter(),
                        FilteringTextInputFormatter.allow(RegExp(r'[A-Z0-9\-]')),
                      ],
                      controller: _passportNumberController,
                      focusNode: _passportNumberFocusNode,
                      hintText: 'e.g. A1234567',
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<VisitorEntryCubit>().onPassportNumberChanged(value),
                      onEditingComplete: () => _notesFocusNode.requestFocus(),
                      errorText: passportNumber.getErrorMessage(context),
                    );
                  },
                ),
              ),

              ///note
              InputFieldDecoration(
                labelText: localizations.notes,
                child: BlocSelector<VisitorEntryCubit, VisitorEntryState, ExtraInput>(
                  selector: (state) => state.notes,
                  builder: (context, notes) {
                    return CommonTextField(
                      maxLines: 3,
                      focusNode: _notesFocusNode,
                      controller: _notesController,
                      hintText: localizations.pleaseEnterNotes,
                      textInputAction: TextInputAction.done,
                      onChanged: (value) => context.read<VisitorEntryCubit>().onNotesChanged(value),
                      errorText: notes.getErrorMessage(context),
                      maxLength: 225,
                    );
                  },
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

enum VisitOfPurpose {
  visitor('Visitor', 1),
  meeting('Meeting', 2),
  delivery('Delivery', 3),
  interview('Interview', 4),
  maintenance('Maintenance', 5),
  other('Other', 6);

  final String? value;
  final int? type;

  const VisitOfPurpose(this.value, this.type);
}

Future<bool> onCheckInDateTimePick(
  TextEditingController dateController,
  BuildContext context,
  String timezone,
  String? selectDate,
) async {
  final currentDateTime = (!selectDate.isNullOrEmpty)
      ? DateTime.parse(selectDate!).toCompanyTimeZone(timezone)
      : getTimezoneCurrentDate(timezone);
  final DateTime? pickedDate = await showDatePicker(
    context: context,
    initialDate: currentDateTime,
    firstDate: currentDateTime,
    lastDate: currentDateTime.add(const Duration(days: 60)),
    initialDatePickerMode: DatePickerMode.day,
  );
  if (pickedDate != null) {
    dateController.text = pickedDate.convertUtcToZone(timezone, 'yyyy-MM-dd');
    if (context.mounted) {
      context.read<VisitorEntryCubit>().onCheckInDateChanged(dateController.text);
    }
    return true;
  }
  return false;
}

Future<bool> onCheckOutDateTimePick(
  TextEditingController dateController,
  BuildContext context,
  String timezone,
  String? selectDate,
) async {
  final l10n = context.localizations;
  final currentDateTime = (!selectDate.isNullOrEmpty)
      ? DateTime.parse(selectDate!).toCompanyTimeZone(timezone)
      : getTimezoneCurrentDate(timezone);
  final selectedDate = await showDatePicker(
    context: context,
    initialDate: currentDateTime,
    firstDate: currentDateTime,
    lastDate: currentDateTime.add(const Duration(days: 60)),
    initialDatePickerMode: DatePickerMode.day,
  );

  if (selectedDate != null && context.mounted) {
    final checkInDateString = context.read<VisitorEntryCubit>().state.checkInDate.value;

    if (checkInDateString.isNotEmpty) {
      final checkInDate = DateTime.tryParse(checkInDateString);

      if (checkInDate != null && selectedDate.isBefore(checkInDate)) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(l10n.checkoutDateCannotBeEarlierThanCheckinDate)));
        return false;
      }
    }
    dateController.text = selectedDate.convertUtcToZone(timezone, 'yyyy-MM-dd');
    context.read<VisitorEntryCubit>().onCheckOutDateChanged(dateController.text);
    return true;
  }
  return false;
}

Future<String> onPickTime(
  TextEditingController timeController,
  TextEditingController dateController,
  BuildContext context,
) async {
  final picked = await onTimePickerOpen(context);

  if (picked != null && context.mounted) {
    final dateTime = DateTime.parse(dateController.text);
    final pickedDateTime = DateTime(dateTime.year, dateTime.month, dateTime.day, picked.hour, picked.minute);

    timeController.text = DateFormat('h:mm a', 'en_US').format(pickedDateTime);
    if (context.mounted) {
      return timeController.text;
    }
  }
  return '';
}

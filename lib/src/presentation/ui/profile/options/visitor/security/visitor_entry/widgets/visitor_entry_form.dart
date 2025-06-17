import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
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
  late final TextEditingController _checkInController;
  late final TextEditingController _checkOutController;
  late final MobileNumberController _mobileNumberController;
  late final TextEditingController _purposeController;
  late final TextEditingController _vehicleNumberController;
  late final TextEditingController _notesController;

  late final FocusNode _firstNameFocusNode;
  late final FocusNode _checkInFocusNode;
  late final FocusNode _checkOutFocusNode;
  late final FocusNode _mobileFocusNode;
  late final FocusNode _purposeFocusNode;
  late final FocusNode _vehicleNumberFocusNode;
  late final FocusNode _notesFocusNode;

  @override
  void initState() {
    super.initState();
    final state = context.read<VisitorEntryCubit>().state;
    final isAdd = state.args?.moduleType == VisitorType.add.value;
    _firstNameController = TextEditingController(text: isAdd ? '' : state.firstName.value);
    _checkInController = TextEditingController(text: isAdd ? '' : state.checkInDate.value);
    _checkOutController = TextEditingController(text: isAdd ? '' : state.checkOutDate.value);
    _purposeController = TextEditingController(text: isAdd ? '' : state.purpose.value);
    _vehicleNumberController = TextEditingController(text: isAdd ? '' : state.vehicleNumber.value);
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
    _checkOutFocusNode = FocusNode();
    _mobileFocusNode = FocusNode();
    _purposeFocusNode = FocusNode();
    _vehicleNumberFocusNode = FocusNode();
    _notesFocusNode = FocusNode();
  }

  @override
  void dispose() {
    _firstNameController.dispose();
    _checkInController.dispose();
    _checkOutController.dispose();
    _mobileNumberController.dispose();
    _purposeController.dispose();
    _vehicleNumberController.dispose();
    _notesController.dispose();

    _firstNameFocusNode.dispose();
    _checkInFocusNode.dispose();
    _checkOutFocusNode.dispose();
    _mobileFocusNode.dispose();
    _purposeFocusNode.dispose();
    _vehicleNumberFocusNode.dispose();
    _notesFocusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    return AutofillGroup(
      child: Column(
        spacing: Spacing.xLarge,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Column(
            spacing: Spacing.normal,
            children: [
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
                      onChanged:
                          (value) => context.read<VisitorEntryCubit>().onMobileChanged(
                            value,
                            _mobileNumberController.country.phoneDetail,
                          ),
                      errorText: mobileInput.displayError?.getErrorMessage(context),
                      inputFormatter: [FilteringTextInputFormatter.digitsOnly],
                    );
                  },
                ),
              ),
              if (context.read<VisitorEntryCubit>().state.args?.moduleType == VisitorType.edit.value) ...[
                BlocSelector<VisitorEntryCubit, VisitorEntryState, ExtraInput>(
                  selector: (state) => state.checkInDate,
                  builder: (context, checkInDate) {
                    return CommonTextField(
                      controller: _checkInController,
                      focusNode: _checkInFocusNode,
                      inputFieldLabel: localizations.checkIn,
                      hintText: localizations.selectCheckinDate,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<VisitorEntryCubit>().onCheckInDateChanged(value),
                      onEditingComplete: () => _checkOutFocusNode.requestFocus(),
                      errorText: checkInDate.getErrorMessage(context),
                      suffixIcon: SvgImageFromAsset(SvgIcons.calendar, color: context.colorScheme.primary),
                      readOnly: true,
                      onTap: () {
                        onCheckInDateTimePick(_checkInController, context);
                        _checkOutController.clear();
                      },
                    );
                  },
                ),
                BlocSelector<VisitorEntryCubit, VisitorEntryState, ({ExtraInput checkOutDate, ExtraInput checkInDate})>(
                  selector: (state) => (checkInDate: state.checkInDate, checkOutDate: state.checkOutDate),
                  builder: (context, state) {
                    return CommonTextField(
                      controller: _checkOutController,
                      focusNode: _checkOutFocusNode,
                      inputFieldLabel: localizations.checkOut,
                      hintText: localizations.selectCheckoutDate,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<VisitorEntryCubit>().onCheckOutDateChanged(value),
                      onEditingComplete: () => _purposeFocusNode.requestFocus(),
                      errorText: state.checkOutDate.getErrorMessage(context),
                      suffixIcon: SvgImageFromAsset(SvgIcons.calendar, color: context.colorScheme.primary),
                      readOnly: true,
                      onTap: () {
                        if (state.checkInDate.value.isEmpty) {
                          ScaffoldMessenger.of(
                            context,
                          ).showSnackBar(const SnackBar(content: Text('Please first select check in date.')));
                        } else {
                          onCheckOutDateTimePick(_checkOutController, context);
                        }
                      },
                    );
                  },
                ),
              ],
              InputFieldDecoration(
                labelText: localizations.purposeOfVisit,
                child: BlocSelector<VisitorEntryCubit, VisitorEntryState, ExtraInput>(
                  selector: (state) => state.purpose,
                  builder: (context, purposeInput) {
                    return CommonTextField(
                      controller: _purposeController,
                      focusNode: _purposeFocusNode,
                      readOnly: true,
                      hintText: localizations.pleaseSelectPurpose,
                      onTap: () {
                        context
                            .push(
                              '${context.currentPath}/common-list',
                              extra: CommonListArgs(
                                data: VisitOfPurpose.values.map((e) => e.value ?? '').toList(),
                                title: localizations.stateList,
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
                      onEditingComplete: () => _notesFocusNode.requestFocus(),
                      errorText: vehicleNumber.getErrorMessage(context),
                    );
                  },
                ),
              ),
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

Future<String> onCheckInDateTimePick(TextEditingController dateController, BuildContext context) async {
  final currentDateTime = DateTime.now();
  await showDatePicker(
    context: context,
    initialDate: currentDateTime,
    firstDate: currentDateTime,
    lastDate: currentDateTime.add(const Duration(days: 60)),
    initialDatePickerMode: DatePickerMode.day,
  ).then((value) {
    if (value != null) {
      dateController.text = value.toLocalString('yyyy-MM-dd');
      if (context.mounted) {
        context.read<VisitorEntryCubit>().onCheckInDateChanged(dateController.text);
        context.read<VisitorEntryCubit>().onCheckOutDateChanged('');
      }
    }
    return '';
  });
  return '';
}

Future<String> onCheckOutDateTimePick(TextEditingController dateController, BuildContext context) async {
  final currentDateTime = DateTime.now();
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
        ).showSnackBar(const SnackBar(content: Text('Check-Out date cannot be earlier than Check-In date.')));
        return '';
      }
    }
    dateController.text = selectedDate.toLocalString('yyyy-MM-dd');
    if (context.mounted) {
      context.read<VisitorEntryCubit>().onCheckOutDateChanged(dateController.text);
    }
  }
  return '';
}

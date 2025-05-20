import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_drop_down.dart';
import 'package:security_saas/src/presentation/components/common_input_field.dart';
import 'package:security_saas/src/presentation/components/mobile_number_field.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/visitor_entry/logic/visitor_entry_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/visitor_entry/logic/visitor_entry_state.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/form_inputs/mobile.dart';

class VisitorEntryForm extends StatefulWidget {
  const VisitorEntryForm({super.key});

  @override
  State<VisitorEntryForm> createState() => _VisitorEntryFormState();
}

class _VisitorEntryFormState extends State<VisitorEntryForm> {
  late final TextEditingController _firstNameController;
  late final TextEditingController _lastNameController;
  late final MobileNumberController _mobileNumberController;
  late final TextEditingController _purposeController;
  late final TextEditingController _vehicleNumberController;

  late final FocusNode _firstNameFocusNode;
  late final FocusNode _lastNameFocusNode;
  late final FocusNode _mobileFocusNode;
  late final FocusNode _purposeFocusNode;
  late final FocusNode _vehicleTypeFocusNode;
  late final FocusNode _vehicleNumberFocusNode;

  @override
  void initState() {
    super.initState();
    final state = context.read<VisitorEntryCubit>().state;
    _firstNameController = TextEditingController(text: state.firstName.value);
    _lastNameController = TextEditingController(text: state.lastName.value);
    _mobileNumberController = MobileNumberController(text: state.mobile.value);
    _purposeController = TextEditingController(text: state.purpose.value);
    _vehicleNumberController = TextEditingController(text: state.vehicleNumber);

    _firstNameFocusNode = FocusNode();
    _lastNameFocusNode = FocusNode();
    _mobileFocusNode = FocusNode();
    _purposeFocusNode = FocusNode();
    _vehicleTypeFocusNode = FocusNode();
    _vehicleNumberFocusNode = FocusNode();
  }

  @override
  void dispose() {
    _firstNameController.dispose();
    _lastNameController.dispose();
    _mobileNumberController.dispose();
    _purposeController.dispose();
    _vehicleNumberController.dispose();

    _firstNameFocusNode.dispose();
    _lastNameFocusNode.dispose();
    _mobileFocusNode.dispose();
    _purposeFocusNode.dispose();
    _vehicleTypeFocusNode.dispose();
    _vehicleNumberFocusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    List<String> vehicleList = ['Car', 'Bike', 'Tempo', 'Truck', 'None'];
    return AutofillGroup(
      child: Column(
        spacing: Spacing.xLarge,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Column(
            spacing: Spacing.normal,
            children: [
              InputFieldDecoration(
                labelText: localizations.firstName,
                child: BlocSelector<VisitorEntryCubit, VisitorEntryState, UserNameInput>(
                  selector: (state) => state.firstName,
                  builder: (context, userName) {
                    return CommonTextField(
                      controller: _firstNameController,
                      focusNode: _firstNameFocusNode,
                      hintText: localizations.enterFirstName,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<VisitorEntryCubit>().onFirstNameChanged(value),
                      onEditingComplete: () => _lastNameFocusNode.requestFocus(),
                      errorText: userName.displayError?.getErrorMessage(context),
                    );
                  },
                ),
              ),
              InputFieldDecoration(
                labelText: localizations.lastName,
                child: BlocSelector<VisitorEntryCubit, VisitorEntryState, UserNameInput>(
                  selector: (state) => state.lastName,
                  builder: (context, userName) {
                    return CommonTextField(
                      controller: _lastNameController,
                      focusNode: _lastNameFocusNode,
                      hintText: localizations.enterLastName,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<VisitorEntryCubit>().onLastNameChanged(value),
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
                      onEditingComplete: () => _purposeFocusNode.requestFocus(),
                      onFieldSubmitted: (_) => _purposeFocusNode.requestFocus(),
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
              InputFieldDecoration(
                labelText: localizations.purposeOfVisit,
                child: BlocSelector<VisitorEntryCubit, VisitorEntryState, ExtraInput>(
                  selector: (state) => state.purpose,
                  builder: (context, purposeInput) {
                    return CommonTextField(
                      controller: _purposeController,
                      focusNode: _purposeFocusNode,
                      hintText: localizations.enterPurpose,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<VisitorEntryCubit>().onPurposeChanged(value),
                      onEditingComplete: () => _vehicleNumberFocusNode.requestFocus(),
                      errorText: purposeInput.displayError?.getErrorMessage(context),
                    );
                  },
                ),
              ),
              BlocSelector<VisitorEntryCubit, VisitorEntryState, String>(
                selector: (state) => state.vehicleType,
                builder: (context, vehicleType) {
                  if (vehicleList.contains(context.read<VisitorEntryCubit>().state.vehicleType) &&
                      context.read<VisitorEntryCubit>().state.vehicleType != vehicleList.last) {
                    return InputFieldDecoration(
                      labelText: localizations.vehicleNumber,
                      child: CommonTextField(
                        controller: _vehicleNumberController,
                        focusNode: _vehicleNumberFocusNode,
                        hintText: localizations.egMh12ab1234,
                        textInputAction: TextInputAction.done,
                        onChanged: (value) => context.read<VisitorEntryCubit>().onVehicleNumberChanged(value),
                        onEditingComplete: () => _vehicleTypeFocusNode.requestFocus(),
                      ),
                    );
                  } else {
                    return Container(height: 0, width: 0);
                  }
                },
              ),
              InputFieldDecoration(
                labelText: localizations.vehicleType,
                child: BlocSelector<VisitorEntryCubit, VisitorEntryState, String>(
                  selector: (state) => state.vehicleType,
                  builder: (context, vehicleType) {
                    return CustomDropDown(
                      items: vehicleList,
                      focus: _vehicleTypeFocusNode,
                      value: vehicleType,
                      onChanged: (value) {
                        context.read<VisitorEntryCubit>().onVehicleTypeChanged(value ?? '');
                      },
                      hintText: localizations.pleaseSelectVehicleType,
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

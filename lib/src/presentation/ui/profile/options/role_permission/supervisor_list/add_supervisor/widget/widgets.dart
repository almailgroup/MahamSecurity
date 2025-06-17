import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/data/services/network/response/supervisor_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/supervisor_list/add_supervisor/logic/add_supervisor_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/supervisor_list/add_supervisor/logic/add_supervisor_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs.dart';


class AddSupervisorForm extends StatefulWidget {
  final SupervisorResponseData args;

  const AddSupervisorForm({super.key, required this.args});

  @override
  State<AddSupervisorForm> createState() => _AddSupervisorFormState();
}

class _AddSupervisorFormState extends State<AddSupervisorForm> {
  late final TextEditingController _fullNameController;
  late final TextEditingController _emailController;
  late final MobileNumberController _mobileNumberController;
  late final TextEditingController _passwordController;

  late final FocusNode _fullNameFocusNode;
  late final FocusNode _emailFocusNode;
  late final FocusNode _mobileFocusNode;
  late final FocusNode _passwordFocusNode;
  late final FocusNode _roleFocusNode;

  @override
  void initState() {
    super.initState();

    final cubit = context.read<AddSupervisorCubit>();
    final state = cubit.state;
    final args = widget.args;
    final isEdit = args.moduleType == FormActionType.edit.value;
    if (isEdit) {
      _setEditData(cubit, args);
    }

    final phoneData = _parsePhoneNumber(args.mobile ?? '');
    _initializeControllers(isEdit, state, args, phoneData);
    _initializeFocusNodes();
  }

  void _setEditData(AddSupervisorCubit cubit, SupervisorResponseData args) {
     final data = _parsePhoneNumber(args.mobile ?? '');
    cubit.setData(
      fullName: args.name ?? '',
      emailAddress: args.email ?? '',
      mobile: data.mobileNumber,
      phoneDetail: data.country?.phoneDetail,
      role: args.roleId?.roleName ?? '',
    );
  }

  ({String countryCode, String mobileNumber, Country? country}) _parsePhoneNumber(String phoneNumber) {
    if (phoneNumber.isEmpty) {
      return (countryCode: '', mobileNumber: '', country: null);
    }

    final spaceIndex = phoneNumber.indexOf(' ');
    if (spaceIndex == -1) {
      return (countryCode: '', mobileNumber: phoneNumber, country: null);
    }

    final countryCode = phoneNumber.substring(1, spaceIndex);
    final mobileNumber = phoneNumber.substring(spaceIndex + 1);
    final country = CountryPickerHelper.getCountryByPhoneCode(countryCode);

    return (countryCode: countryCode, mobileNumber: mobileNumber, country: country);
  }

  void _initializeControllers(
    bool isEdit,
    AddSupervisorState state,
    SupervisorResponseData args,
    ({String countryCode, String mobileNumber, Country? country}) phoneData,
  ) {
    _fullNameController = TextEditingController(text: isEdit ? (args.name ?? '') : state.fullName.value);
    _emailController = TextEditingController(text: isEdit ? (args.email ?? '') : state.emailAddress.value);
    _passwordController = TextEditingController();
    _mobileNumberController = MobileNumberController(
      text: isEdit ? phoneData.mobileNumber : state.mobile.value,
      isoCode: phoneData.country?.iso3Code ?? '',
    );
  }

  void _initializeFocusNodes() {
    _fullNameFocusNode = FocusNode();
    _emailFocusNode = FocusNode();
    _mobileFocusNode = FocusNode();
    _passwordFocusNode = FocusNode();
    _roleFocusNode = FocusNode();
  }

  @override
  void dispose() {
    _fullNameController.dispose();
    _mobileNumberController.dispose();
    _emailController.dispose();
    _passwordController.dispose();

    _fullNameFocusNode.dispose();
    _mobileFocusNode.dispose();
    _passwordFocusNode.dispose();
    _roleFocusNode.dispose();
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
              ///first name
              InputFieldDecoration(
                labelText: localizations.fullName,
                child: BlocSelector<AddSupervisorCubit, AddSupervisorState, UserNameInput>(
                  selector: (state) => state.fullName,
                  builder: (context, userName) {
                    return CommonTextField(
                      controller: _fullNameController,
                      focusNode: _fullNameFocusNode,
                      hintText: localizations.enterFirstName,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<AddSupervisorCubit>().onFullNameChanged(value),
                      onEditingComplete: () => _emailFocusNode.requestFocus(),
                      errorText: userName.displayError?.getErrorMessage(context),
                    );
                  },
                ),
              ),

              ///email address
              InputFieldDecoration(
                labelText: localizations.emailAddress,
                child: BlocSelector<AddSupervisorCubit, AddSupervisorState, EmailAddressInput>(
                  selector: (state) => state.emailAddress,
                  builder: (context, emailAddress) {
                    return CommonTextField(
                      controller: _emailController,
                      focusNode: _emailFocusNode,
                      hintText: localizations.enterYourEmailAddress,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<AddSupervisorCubit>().onEmailChanged(value),
                      onEditingComplete: () => _mobileFocusNode.requestFocus(),
                      errorText: emailAddress.displayError?.getErrorMessage(context),
                    );
                  },
                ),
              ),

              ///mobile number
              InputFieldDecoration(
                labelText: localizations.mobileNumber,
                child: BlocSelector<AddSupervisorCubit, AddSupervisorState, MobileInput>(
                  selector: (state) => state.mobile,
                  builder: (context, mobileInput) {
                    return MobileNumberField(
                      isMobileField: true,
                      controller: _mobileNumberController,
                      mobileFocus: _mobileFocusNode,
                      keyboardType: TextInputType.number,
                      hintText: localizations.enterMobileNumber,
                      onEditingComplete: () => _passwordFocusNode.requestFocus(),
                      onChanged: (value) {
                        context.read<AddSupervisorCubit>().onMobileChanged(
                          value,
                          _mobileNumberController.country.phoneDetail,
                        );
                      },
                      errorText: mobileInput.displayError?.getErrorMessage(context),
                      inputFormatter: [FilteringTextInputFormatter.digitsOnly],
                    );
                  },
                ),
              ),
              if (widget.args.id.isNullOrEmpty) ...[
                ///password
                InputFieldDecoration(
                  labelText: localizations.password,
                  child: BlocSelector<AddSupervisorCubit, AddSupervisorState, PasswordInput>(
                    selector: (state) => state.password,
                    builder: (context, password) {
                      return PasswordTextField(
                        controller: _passwordController,
                        focusNode: _passwordFocusNode,
                        hintText:
                            context.read<AddSupervisorCubit>().state.args?.moduleType == FormActionType.add.value
                                ? localizations.enterPassword
                                : localizations.enterPasswordLeaveEmptyIfUnchanged,
                        textInputAction: TextInputAction.next,
                        onChanged: (value) => context.read<AddSupervisorCubit>().onPasswordChanged(value),
                        onEditingComplete: () => _roleFocusNode.requestFocus(),
                        errorText: password.displayError?.getErrorMessage(context),
                      );
                    },
                  ),
                ),
              ],

              ///guardType
              InputFieldDecoration(
                labelText: localizations.role,
                child:
                    BlocSelector<AddSupervisorCubit, AddSupervisorState, ({ExtraInput role, List<dynamic> roleList})>(
                      selector: (state) => (role: state.role, roleList: state.roleList),

                      builder: (context, value) {
                        final role = value.role;
                        final roleList = value.roleList;
                        final items =
                            roleList
                                .map((e) => e.roleName?.toString() ?? '')
                                .where((title) => title.isNotEmpty)
                                .toList();
                        return CustomDropDown(
                          key: ValueKey(items.length),
                          items: items,
                          focus: _roleFocusNode,
                          value: role.value,
                          onChanged: (value) {
                            context.read<AddSupervisorCubit>().onRoleChanged(value ?? '');
                          },
                          hintText: localizations.selectRole,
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

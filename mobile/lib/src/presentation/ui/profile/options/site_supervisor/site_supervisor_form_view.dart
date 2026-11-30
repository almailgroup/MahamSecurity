import 'dart:io';

import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/common/list/list_screen.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/widgets/change_leave_policy_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/site_supervisor/logic/site_supervisor_form.dart';
import 'package:security_saas/src/presentation/ui/profile/options/site_supervisor/logic/site_supervisor_form_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/site_supervisor/logic/site_supervisor_form_state.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_notification/add/widgets/widgets.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class SiteSupervisorFormScreen extends StatelessWidget {
  const SiteSupervisorFormScreen({super.key, this.siteSupervisorId});

  final String? siteSupervisorId;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => SiteSupervisorFormCubit(
        siteSupervisorId: siteSupervisorId,
        gateway: RepositoryProvider.of<SiteSupervisorRepository>(context),
        companyRepository: RepositoryProvider.of<CompanyRepository>(context),
        commonRepository: RepositoryProvider.of<CommonRepository>(context),
        amazonRepository: RepositoryProvider.of<AmazonRepository>(context),
        guardRepository: RepositoryProvider.of<GuardRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
      )..initialize(),
      child: BlocListener<SiteSupervisorFormCubit, SiteSupervisorFormState>(
        listenWhen: (previous, current) => previous.submitStatus != current.submitStatus,
        listener: (context, state) {
          if (state.submitStatus case ProgressStatusSuccess<bool>()) {
            final l10n = context.localizations;
            showSuccessMessage(
              context: context,
              content: siteSupervisorId == null || siteSupervisorId!.isEmpty
                  ? l10n.siteSupervisorCreatedSuccessfully
                  : l10n.siteSupervisorUpdatedSuccessfully,
            );
            context.pop(true);
          }
        },
        child: const _SiteSupervisorFormView(),
      ),
    );
  }
}

class _SiteSupervisorFormView extends StatelessWidget {
  const _SiteSupervisorFormView();

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<SiteSupervisorFormCubit>();
    final l10n = context.localizations;
    final isEdit = cubit.isEdit;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final permissions = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final allowed = siteSupervisorActionAllowed(
      userType: userData?.userType,
      permissions: permissions,
      requiredKeys: isEdit
          ? [RolePermissionEnum.siteSupervisorList.key, RolePermissionEnum.siteSupervisorUpdate.key]
          : [RolePermissionEnum.siteSupervisorList.key, RolePermissionEnum.siteSupervisorAdd.key],
    );
    if (!allowed) {
      return Scaffold(
        appBar: CustomAppBar(title: isEdit ? l10n.editSiteSupervisor : l10n.addSiteSupervisor),
        body: const AccessDeniedView(),
      );
    }
    return Scaffold(
      appBar: CustomAppBar(title: isEdit ? l10n.editSiteSupervisor : l10n.addSiteSupervisor),
      bottomNavigationBar: BottomButtonView(
        child: BlocBuilder<SiteSupervisorFormCubit, SiteSupervisorFormState>(
          buildWhen: (previous, current) =>
              previous.submitStatus != current.submitStatus ||
              previous.leavePolicies != current.leavePolicies ||
              previous.formReady != current.formReady,
          builder: (context, state) {
            final submitting = state.submitStatus is ProgressStatusProcessing;
            final waitingForFormData = !state.formReady;
            final missingLeavePolicy = state.formReady && state.leavePolicies.isEmpty;
            return ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: submitting || waitingForFormData || missingLeavePolicy
                  ? null
                  : () => context.read<SiteSupervisorFormCubit>().submit(),
              child: Text(isEdit ? l10n.update : l10n.create),
            );
          },
        ),
      ),
      body: BlocBuilder<SiteSupervisorFormCubit, SiteSupervisorFormState>(
        buildWhen: (previous, current) => previous.formReady != current.formReady,
        builder: (context, state) {
          if (isEdit && !state.formReady) {
            return const Center(child: CircularProgressIndicator());
          }
          return const _SiteSupervisorFormFields();
        },
      ),
    );
  }
}

class _SiteSupervisorFormFields extends StatefulWidget {
  const _SiteSupervisorFormFields();

  @override
  State<_SiteSupervisorFormFields> createState() => _SiteSupervisorFormFieldsState();
}

class _SiteSupervisorFormFieldsState extends State<_SiteSupervisorFormFields> {
  late final TextEditingController _name;
  late final TextEditingController _email;
  late final TextEditingController _password;
  late final TextEditingController _supervisorNumber;
  late final TextEditingController _height;
  late final TextEditingController _weight;
  late final TextEditingController _dob;
  late final TextEditingController _joinDate;
  late final TextEditingController _address;
  late final TextEditingController _country;
  late final TextEditingController _stateName;
  late final TextEditingController _city;
  late final TextEditingController _presentCountry;
  late final TextEditingController _presentState;
  late final TextEditingController _presentCity;
  late final TextEditingController _nationality;
  late final TextEditingController _notes;
  late final TextEditingController _civilId;
  late final TextEditingController _civilExpiry;
  late final TextEditingController _passport;
  late final TextEditingController _passportExpiry;
  late final TextEditingController _licence;
  late final TextEditingController _licenceExpiry;
  late final TextEditingController _qualification;
  late final TextEditingController _experience;
  late final TextEditingController _presentAddress;
  late final TextEditingController _documents;
  late final MobileNumberController _mobile;
  final FocusNode _nameFocus = FocusNode();
  final FocusNode _emailFocus = FocusNode();
  final FocusNode _mobileFocus = FocusNode();
  final FocusNode _passwordFocus = FocusNode();
  final FocusNode _heightFocus = FocusNode();
  final FocusNode _weightFocus = FocusNode();
  final FocusNode _addressFocus = FocusNode();
  final FocusNode _presentAddressFocus = FocusNode();
  final FocusNode _supervisorNumberFocus = FocusNode();
  final FocusNode _passportFocus = FocusNode();
  final FocusNode _civilIdFocus = FocusNode();
  final FocusNode _licenceFocus = FocusNode();
  final FocusNode _qualificationFocus = FocusNode();
  final FocusNode _experienceFocus = FocusNode();
  final FocusNode _notesFocus = FocusNode();
  int _leavePolicyPickerToken = 0;

  @override
  void initState() {
    super.initState();
    final input = context.read<SiteSupervisorFormCubit>().state.input;
    final storedMobile = splitStoredMobile(input.mobile);
    final country = storedMobile.dialCode.isEmpty
        ? null
        : CountryPickerHelper.getCountryByPhoneCode(storedMobile.dialCode);
    _mobile = MobileNumberController(text: storedMobile.subscriber, isoCode: country?.iso3Code);
    _name = TextEditingController(text: input.name);
    _email = TextEditingController(text: input.email);
    _password = TextEditingController();
    _supervisorNumber = TextEditingController(text: input.supervisorNumber);
    _height = TextEditingController(text: input.height);
    _weight = TextEditingController(text: input.weight);
    _dob = TextEditingController(text: input.dateOfBirth);
    _joinDate = TextEditingController(text: input.joinDate);
    _address = TextEditingController(text: input.address);
    _country = TextEditingController(text: input.country);
    _stateName = TextEditingController(text: input.stateName);
    _city = TextEditingController(text: input.city);
    _presentCountry = TextEditingController(text: input.presentCountry);
    _presentState = TextEditingController(text: input.presentState);
    _presentCity = TextEditingController(text: input.presentCity);
    final selectedNationality = context
        .read<SiteSupervisorFormCubit>()
        .state
        .countries
        .firstWhereOrNull((item) => item.id == input.nationality);
    _nationality = TextEditingController(text: selectedNationality?.nationality ?? selectedNationality?.name ?? '');
    _notes = TextEditingController(text: input.notes);
    _civilId = TextEditingController(text: input.civilId);
    _civilExpiry = TextEditingController(text: input.civilIdExpiryDate);
    _passport = TextEditingController(text: input.passportNumber);
    _passportExpiry = TextEditingController(text: input.passportExpiryDate);
    _licence = TextEditingController(text: input.drivingLicence);
    _licenceExpiry = TextEditingController(text: input.drivingLicenceExpiryDate);
    _qualification = TextEditingController(text: input.qualification);
    _experience = TextEditingController(text: input.experience);
    _presentAddress = TextEditingController(text: input.presentAddress);
    _documents = TextEditingController();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final phoneDetail = _mobile.country.phoneDetail;
      _change(
        _input.copyWith(mobileMinLength: phoneDetail.minLength, mobileMaxLength: phoneDetail.maxLength),
      );
    });
  }

  @override
  void dispose() {
    for (final controller in [
      _name,
      _email,
      _password,
      _supervisorNumber,
      _height,
      _weight,
      _dob,
      _joinDate,
      _address,
      _country,
      _stateName,
      _city,
      _presentCountry,
      _presentState,
      _presentCity,
      _nationality,
      _notes,
      _civilId,
      _civilExpiry,
      _passport,
      _passportExpiry,
      _licence,
      _licenceExpiry,
      _qualification,
      _experience,
      _presentAddress,
      _documents,
    ]) {
      controller.dispose();
    }
    for (final node in [
      _nameFocus,
      _emailFocus,
      _mobileFocus,
      _passwordFocus,
      _heightFocus,
      _weightFocus,
      _addressFocus,
      _presentAddressFocus,
      _supervisorNumberFocus,
      _passportFocus,
      _civilIdFocus,
      _licenceFocus,
      _qualificationFocus,
      _experienceFocus,
      _notesFocus,
    ]) {
      node.dispose();
    }
    _mobile.dispose();
    super.dispose();
  }

  void _focus(FocusNode node) => node.requestFocus();

  void _focusAfterMobile() {
    final isEdit = context.read<SiteSupervisorFormCubit>().isEdit;
    _focus(isEdit ? _heightFocus : _passwordFocus);
  }

  void _focusAfterPermanentAddress() {
    final sameAsPermanent = context.read<SiteSupervisorFormCubit>().state.input.isPresentSameAsPermanent;
    _focus(sameAsPermanent ? _supervisorNumberFocus : _presentAddressFocus);
  }

  void _change(SiteSupervisorFormInput input) {
    context.read<SiteSupervisorFormCubit>().updateInput(input);
  }

  Future<void> _onLeavePolicySelected(LeavePolicyData? policy) async {
    if (policy == null) return;
    final cubit = context.read<SiteSupervisorFormCubit>();
    final currentId = cubit.state.input.leavePolicyId.trim();
    final nextId = policy.id.trim();
    if (nextId.isEmpty || nextId == currentId) return;

    if (!cubit.isEdit || currentId.isEmpty) {
      _change(_input.copyWith(leavePolicyId: nextId));
      return;
    }

    final supervisorId = cubit.siteSupervisorId ?? '';
    if (supervisorId.isEmpty) return;

    FocusManager.instance.primaryFocus?.unfocus();
    try {
      final canChange = await cubit.canChangeLeavePolicy(supervisorId);
      if (!mounted) return;
      if (!canChange.canChange) {
        _revertLeavePolicyPicker();
        showErrorMessage(
          context: context,
          content: canChange.message ?? context.localizations.cannotChangeLeavePolicy,
        );
        return;
      }

      final preview = await cubit.previewLeavePolicyChange(supervisorId: supervisorId, newPolicyId: nextId);
      if (!mounted) return;
      final overrides = await showDialog<List<LeaveBalanceOverride>>(
        context: context,
        barrierDismissible: false,
        builder: (dialogContext) => ChangeLeavePolicyDialog(
          newPolicyName: policy.policyName,
          preview: preview,
          onCancel: () => Navigator.of(dialogContext).pop(),
          onConfirm: (value) => Navigator.of(dialogContext).pop(value),
        ),
      );
      if (!mounted) return;
      if (overrides == null) {
        _revertLeavePolicyPicker();
        return;
      }

      final saved = await cubit.confirmLeavePolicyChange(
        supervisorId: supervisorId,
        request: ConfirmLeavePolicyRequest(newPolicyId: nextId, leaveBalanceOverrides: overrides),
      );
      if (!mounted) return;
      if (saved) {
        _change(_input.copyWith(leavePolicyId: nextId));
      } else {
        _revertLeavePolicyPicker();
      }
    } catch (error) {
      if (!mounted) return;
      _revertLeavePolicyPicker();
      final message = error is InvalidResponseException && (error.message?.trim().isNotEmpty ?? false)
          ? error.message!.trim()
          : context.localizations.cannotChangeLeavePolicy;
      showErrorMessage(context: context, content: message);
    }
  }

  void _revertLeavePolicyPicker() {
    setState(() => _leavePolicyPickerToken++);
  }

  SiteSupervisorFormInput get _input => context.read<SiteSupervisorFormCubit>().state.input;

  String? _error(SiteSupervisorFormState state, SiteSupervisorField field) {
    final code = state.errors[field];
    final showMobileLength =
        field == SiteSupervisorField.mobile && code == SiteSupervisorErrorCode.mobileLength;
    if (!state.showErrors && !showMobileLength) return null;
    if (code == SiteSupervisorErrorCode.civilOrPassport || code == SiteSupervisorErrorCode.emailOrMobile) {
      return null;
    }
    return siteSupervisorErrorText(context.localizations, code);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final cubit = context.read<SiteSupervisorFormCubit>();
    return BlocBuilder<SiteSupervisorFormCubit, SiteSupervisorFormState>(
      builder: (context, state) {
        final input = state.input;
        return ListView(
          padding: const EdgeInsets.all(Spacing.large),
          children: [
            Center(
              child: ConstrainedBox(
                constraints: LayoutConstraints.forms,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: Spacing.medium,
                  children: [
                    if (state.formReady && state.leavePolicies.isEmpty)
                      _SiteSupervisorPrerequisiteBanner(isAddMode: !cubit.isEdit),
                    _profilePicker(context, state),
                    InputFieldDecoration(
                      labelText: l10n.fullName,
                      isRequired: true,
                      child: CommonTextField(
                        controller: _name,
                        focusNode: _nameFocus,
                        hintText: l10n.enterFullName,
                        errorText: _error(state, SiteSupervisorField.name),
                        textInputAction: TextInputAction.next,
                        onEditingComplete: () => _focus(_emailFocus),
                        onChanged: (value) => _change(_input.copyWith(name: value)),
                      ),
                    ),
                    InputFieldDecoration(
                      labelText: l10n.emailAddress,
                      child: CommonTextField(
                        controller: _email,
                        focusNode: _emailFocus,
                        hintText: l10n.enterYourEmailAddress,
                        keyboardType: TextInputType.emailAddress,
                        textInputAction: TextInputAction.next,
                        onEditingComplete: () => _focus(_mobileFocus),
                        errorText: _error(state, SiteSupervisorField.email),
                        onChanged: (value) => _change(_input.copyWith(email: value)),
                      ),
                    ),
                    InputFieldDecoration(
                      labelText: l10n.mobileNumber,
                      child: MobileNumberField(
                        controller: _mobile,
                        mobileFocus: _mobileFocus,
                        isMobileField: true,
                        keyboardType: TextInputType.phone,
                        hintText: l10n.enterMobileNumber,
                        textInputAction: TextInputAction.next,
                        onEditingComplete: _focusAfterMobile,
                        inputFormatter: [FilteringTextInputFormatter.digitsOnly],
                        errorText: _error(state, SiteSupervisorField.mobile),
                        onChanged: (value) {
                          final phoneDetail = _mobile.country.phoneDetail;
                          _change(
                            _input.copyWith(
                              mobile: formatSiteSupervisorMobile(dialCode: _mobile.countryCode, subscriber: value),
                              mobileMinLength: phoneDetail.minLength,
                              mobileMaxLength: phoneDetail.maxLength,
                            ),
                          );
                        },
                      ),
                    ),
                    if (input.email.trim().isEmpty && input.mobile.trim().isEmpty)
                      _requirementNotice(context, l10n.mobileOrEmailRequiredError),
                    if (!cubit.isEdit)
                      InputFieldDecoration(
                        labelText: l10n.password,
                        isRequired: true,
                        child: PasswordTextField(
                          controller: _password,
                          focusNode: _passwordFocus,
                          hintText: l10n.enterYourPassword,
                          textInputAction: TextInputAction.next,
                          onEditingComplete: () => _focus(_heightFocus),
                          errorText: _error(state, SiteSupervisorField.password),
                          onChanged: (value) => _change(_input.copyWith(password: value)),
                        ),
                      ),
                    InputFieldDecoration(
                      labelText: l10n.gender,
                      isRequired: true,
                      child: CustomDropDown<GenderType>(
                        items: GenderType.values,
                        value: GenderType.values.firstWhereOrNull((item) => item.name.toLowerCase() == input.gender),
                        hintText: l10n.selectGender,
                        dropDownPadding: false,
                        itemModel: (value) => value?.getLocalizedValue() ?? '',
                        validator: (_) => _error(state, SiteSupervisorField.gender),
                        onChanged: (value) => _change(_input.copyWith(gender: value?.name.toLowerCase() ?? '')),
                      ),
                    ),
                    _dateField(
                      context,
                      label: l10n.dateOfBirth,
                      hintText: l10n.dateOfBirth,
                      controller: _dob,
                      requiredField: true,
                      error: _error(state, SiteSupervisorField.dateOfBirth),
                      isDob: true,
                      onChanged: (value) => _change(_input.copyWith(dateOfBirth: value)),
                    ),
                    Row(
                      spacing: Spacing.medium,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Flexible(
                          child: InputFieldDecoration(
                            labelText: l10n.height,
                            child: CommonTextField(
                              controller: _height,
                              focusNode: _heightFocus,
                              hintText: l10n.enterHeight,
                              keyboardType: const TextInputType.numberWithOptions(decimal: true),
                              textInputAction: TextInputAction.next,
                              onEditingComplete: () => _focus(_weightFocus),
                              errorText: _error(state, SiteSupervisorField.height),
                              onChanged: (value) => _change(_input.copyWith(height: value)),
                            ),
                          ),
                        ),
                        Flexible(
                          child: InputFieldDecoration(
                            labelText: l10n.weight,
                            child: CommonTextField(
                              controller: _weight,
                              focusNode: _weightFocus,
                              hintText: l10n.enterWeight,
                              keyboardType: const TextInputType.numberWithOptions(decimal: true),
                              textInputAction: TextInputAction.next,
                              onEditingComplete: () => _focus(_addressFocus),
                              errorText: _error(state, SiteSupervisorField.weight),
                              onChanged: (value) => _change(_input.copyWith(weight: value)),
                            ),
                          ),
                        ),
                      ],
                    ),
                    _addressCard(
                      context,
                      title: l10n.permanentAddress,
                      requiredTitle: true,
                      children: [
                        InputFieldDecoration(
                          labelText: l10n.addressLabel,
                          isRequired: true,
                          child: CommonTextField(
                            controller: _address,
                            focusNode: _addressFocus,
                            hintText: l10n.permanentPleaseEnterAddress,
                            textInputAction: TextInputAction.next,
                            onEditingComplete: _focusAfterPermanentAddress,
                            errorText: _error(state, SiteSupervisorField.address),
                            onChanged: (value) => _change(_input.copyWith(address: value)),
                          ),
                        ),
                        _locationField(
                          context,
                          label: l10n.country,
                          hint: l10n.permanentPleaseSelectCountry,
                          controller: _country,
                          requiredField: true,
                          error: _error(state, SiteSupervisorField.countryId),
                          onTap: () => _openLocationList(
                            context,
                            items: state.countries.map((item) => item.name ?? '').where((item) => item.isNotEmpty).toList(),
                            title: l10n.countryList,
                            selected: input.country,
                            controller: _country,
                            onSelected: (name) async {
                              final country = state.countries.firstWhereOrNull((item) => item.name == name);
                              _stateName.clear();
                              _city.clear();
                              await cubit.onCountryChanged(country);
                              if (!context.mounted || cubit.state.states.isNotEmpty) return;
                              _stateName.text = l10n.thisCountryHasNoState;
                              _city.text = l10n.thisStateHasNoCity;
                            },
                          ),
                        ),
                        _locationField(
                          context,
                          label: l10n.state,
                          hint: l10n.permanentPleaseSelectState,
                          controller: _stateName,
                          onTap: () {
                            if (cubit.state.input.countryId.isEmpty) {
                              showErrorMessage(context: context, content: l10n.pleaseSelectCountryFirst);
                              return;
                            }
                            _openLocationList(
                              context,
                              items: cubit.state.states.map((item) => item.name ?? '').where((item) => item.isNotEmpty).toList(),
                              title: l10n.stateList,
                              selected: cubit.state.input.stateName,
                              controller: _stateName,
                              onSelected: (name) async {
                                final selected = cubit.state.states.firstWhereOrNull((item) => item.name == name);
                                _city.clear();
                                await cubit.onStateChanged(selected);
                                if (!context.mounted || cubit.state.cities.isNotEmpty) return;
                                _city.text = l10n.thisStateHasNoCity;
                              },
                            );
                          },
                        ),
                        _locationField(
                          context,
                          label: l10n.city,
                          hint: l10n.permanentPleaseSelectCity,
                          controller: _city,
                          onTap: () {
                            if (cubit.state.input.stateId.isEmpty) {
                              showErrorMessage(context: context, content: l10n.pleaseSelectStateFirst);
                              return;
                            }
                            _openLocationList(
                              context,
                              items: cubit.state.cities.map((item) => item.name ?? '').where((item) => item.isNotEmpty).toList(),
                              title: l10n.cityList,
                              selected: cubit.state.input.city,
                              controller: _city,
                              onSelected: (name) async {
                                final selected = cubit.state.cities.firstWhereOrNull((item) => item.name == name);
                                cubit.onCityChanged(selected);
                              },
                            );
                          },
                        ),
                      ],
                    ),
                    _addressCard(
                      context,
                      title: l10n.presentAddressLabel,
                      children: [
                        Row(
                          children: [
                            SizedBox(
                              height: 24,
                              width: 24,
                              child: Checkbox(
                                value: input.isPresentSameAsPermanent,
                                side: BorderSide(color: context.colorScheme.onPrimaryContainer, width: 1.5),
                                activeColor: context.colorScheme.primary,
                                checkColor: context.colorScheme.onPrimary,
                                onChanged: (value) {
                                  cubit.setSameAsPermanent(value ?? false);
                                  if (value ?? false) {
                                    _presentAddress.text = cubit.state.input.presentAddress;
                                    _presentCountry.text = _country.text;
                                    _presentState.text = _stateName.text;
                                    _presentCity.text = _city.text;
                                  }
                                },
                              ),
                            ),
                            const Gap(Spacing.small),
                            Expanded(child: Text(l10n.sameAsPermanentAddress, style: context.textTheme.bodyMedium)),
                          ],
                        ),
                        IgnorePointer(
                          ignoring: input.isPresentSameAsPermanent,
                          child: AnimatedOpacity(
                            duration: const Duration(milliseconds: 200),
                            opacity: input.isPresentSameAsPermanent ? 0.6 : 1,
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              spacing: Spacing.medium,
                              children: [
                                InputFieldDecoration(
                                  labelText: l10n.addressLabel,
                                  child: CommonTextField(
                                    controller: _presentAddress,
                                    focusNode: _presentAddressFocus,
                                    enabled: !input.isPresentSameAsPermanent,
                                    hintText: l10n.presentPleaseEnterAddress,
                                    textInputAction: TextInputAction.next,
                                    onEditingComplete: () => _focus(_supervisorNumberFocus),
                                    onChanged: (value) => _change(_input.copyWith(presentAddress: value)),
                                  ),
                                ),
                                _locationField(
                                  context,
                                  label: l10n.country,
                                  hint: l10n.presentPleaseSelectCountry,
                                  controller: _presentCountry,
                                  enabled: !input.isPresentSameAsPermanent,
                                  onTap: () => _openLocationList(
                                    context,
                                    items: state.countries.map((item) => item.name ?? '').where((item) => item.isNotEmpty).toList(),
                                    title: l10n.countryList,
                                    selected: input.presentCountry,
                                    controller: _presentCountry,
                                    onSelected: (name) async {
                                      final country = state.countries.firstWhereOrNull((item) => item.name == name);
                                      _presentState.clear();
                                      _presentCity.clear();
                                      await cubit.onPresentCountryChanged(country);
                                      if (!context.mounted || cubit.state.presentStates.isNotEmpty) return;
                                      _presentState.text = l10n.thisCountryHasNoState;
                                      _presentCity.text = l10n.thisStateHasNoCity;
                                    },
                                  ),
                                ),
                                _locationField(
                                  context,
                                  label: l10n.state,
                                  hint: l10n.presentPleaseSelectState,
                                  controller: _presentState,
                                  enabled: !input.isPresentSameAsPermanent,
                                  onTap: () {
                                    if (cubit.state.input.presentCountryId.isEmpty) {
                                      showErrorMessage(context: context, content: l10n.pleaseSelectCountryFirst);
                                      return;
                                    }
                                    _openLocationList(
                                      context,
                                      items: cubit.state.presentStates
                                          .map((item) => item.name ?? '')
                                          .where((item) => item.isNotEmpty)
                                          .toList(),
                                      title: l10n.stateList,
                                      selected: cubit.state.input.presentState,
                                      controller: _presentState,
                                      onSelected: (name) async {
                                        final selected = cubit.state.presentStates.firstWhereOrNull((item) => item.name == name);
                                        _presentCity.clear();
                                        await cubit.onPresentStateChanged(selected);
                                        if (!context.mounted || cubit.state.presentCities.isNotEmpty) return;
                                        _presentCity.text = l10n.thisStateHasNoCity;
                                      },
                                    );
                                  },
                                ),
                                _locationField(
                                  context,
                                  label: l10n.city,
                                  hint: l10n.presentPleaseSelectCity,
                                  controller: _presentCity,
                                  enabled: !input.isPresentSameAsPermanent,
                                  onTap: () {
                                    if (cubit.state.input.presentStateId.isEmpty) {
                                      showErrorMessage(context: context, content: l10n.pleaseSelectStateFirst);
                                      return;
                                    }
                                    _openLocationList(
                                      context,
                                      items: cubit.state.presentCities
                                          .map((item) => item.name ?? '')
                                          .where((item) => item.isNotEmpty)
                                          .toList(),
                                      title: l10n.cityList,
                                      selected: cubit.state.input.presentCity,
                                      controller: _presentCity,
                                      onSelected: (name) async {
                                        final selected = cubit.state.presentCities.firstWhereOrNull((item) => item.name == name);
                                        cubit.onPresentCityChanged(selected);
                                      },
                                    );
                                  },
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                    _locationField(
                      context,
                      label: l10n.nationalityLabel,
                      hint: l10n.enterNationality,
                      controller: _nationality,
                      requiredField: true,
                      error: _error(state, SiteSupervisorField.nationality),
                      onTap: () => _openLocationList(
                        context,
                        items: state.countries
                            .map((item) => item.nationality ?? '')
                            .where((item) => item.isNotEmpty)
                            .toList(),
                        title: l10n.nationalityLabel,
                        selected: _nationality.text,
                        controller: _nationality,
                        onSelected: (name) async {
                          final country = state.countries.firstWhereOrNull((item) => item.nationality == name);
                          _change(_input.copyWith(nationality: country?.id ?? ''));
                        },
                      ),
                    ),
                    InputFieldDecoration(
                      labelText: l10n.site,
                      isRequired: true,
                      child: Builder(
                        builder: (context) {
                          final activeSites = state.sites
                              .where((site) => site.isActive == ActiveStatus.active.value)
                              .toList();
                          return MultiSelectField<SiteData>(
                            items: activeSites,
                            selectedIds: input.siteIds,
                            idOf: (site) => site.id,
                            labelOf: (site) => site.name ?? '',
                            hintText: l10n.selectSites,
                            dialogTitle: l10n.selectSites,
                            noDataText: l10n.noSiteAvailable,
                            errorText: _error(state, SiteSupervisorField.siteIds),
                            onChanged: (ids) => _change(_input.copyWith(siteIds: ids)),
                          );
                        },
                      ),
                    ),
                    InputFieldDecoration(
                      labelText: l10n.leavePolicy,
                      isRequired: true,
                      child: CustomDropDown<LeavePolicyData>(
                        key: ValueKey('${input.leavePolicyId}_$_leavePolicyPickerToken'),
                        items: state.leavePolicies,
                        enableSearch: true,
                        dropDownPadding: false,
                        value: state.leavePolicies.firstWhereOrNull((item) => item.id == input.leavePolicyId),
                        hintText: '${l10n.select} ${l10n.leavePolicy}',
                        itemModel: (value) => value?.policyName ?? '',
                        validator: (_) => _error(state, SiteSupervisorField.leavePolicyId),
                        onChanged: _onLeavePolicySelected,
                      ),
                    ),
                    InputFieldDecoration(
                      labelText: l10n.siteSupervisorId,
                      child: CommonTextField(
                        controller: _supervisorNumber,
                        focusNode: _supervisorNumberFocus,
                        hintText: l10n.enterSiteSupervisorId,
                        textInputAction: TextInputAction.next,
                        onEditingComplete: () => _focus(_passportFocus),
                        errorText: _error(state, SiteSupervisorField.supervisorNumber),
                        onChanged: (value) => _change(_input.copyWith(supervisorNumber: value)),
                      ),
                    ),
                    _dateField(
                      context,
                      label: l10n.joinDate,
                      hintText: l10n.hintJoinDate,
                      controller: _joinDate,
                      requiredField: true,
                      error: _error(state, SiteSupervisorField.joinDate),
                      onChanged: (value) => _change(_input.copyWith(joinDate: value)),
                    ),
                    InputFieldDecoration(
                      labelText: l10n.passportNumberLabel,
                      child: CommonTextField(
                        controller: _passport,
                        focusNode: _passportFocus,
                        hintText: l10n.enterPassportNumber,
                        textCapitalization: TextCapitalization.characters,
                        textInputAction: TextInputAction.next,
                        onEditingComplete: () => _focus(_civilIdFocus),
                        errorText: _error(state, SiteSupervisorField.passportNumber),
                        onChanged: (value) => _change(_input.copyWith(passportNumber: value)),
                      ),
                    ),
                    _dateField(
                      context,
                      label: l10n.passportExpiryDate,
                      controller: _passportExpiry,
                      requiredField: input.passportNumber.trim().isNotEmpty,
                      error: _error(state, SiteSupervisorField.passportExpiryDate),
                      isExpiry: true,
                      onChanged: (value) => _change(_input.copyWith(passportExpiryDate: value)),
                    ),
                    InputFieldDecoration(
                      labelText: l10n.civilIdLabel,
                      child: CommonTextField(
                        controller: _civilId,
                        focusNode: _civilIdFocus,
                        hintText: l10n.enterCivilId,
                        keyboardType: TextInputType.number,
                        textInputAction: TextInputAction.next,
                        onEditingComplete: () => _focus(_licenceFocus),
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(12)],
                        errorText: _error(state, SiteSupervisorField.civilId),
                        onChanged: (value) => _change(_input.copyWith(civilId: value)),
                      ),
                    ),
                    _dateField(
                      context,
                      label: l10n.civilIdExpiryDateLabel,
                      controller: _civilExpiry,
                      requiredField: input.civilId.trim().isNotEmpty,
                      error: _error(state, SiteSupervisorField.civilIdExpiryDate),
                      isExpiry: true,
                      onChanged: (value) => _change(_input.copyWith(civilIdExpiryDate: value)),
                    ),
                    if (input.civilId.trim().isEmpty && input.passportNumber.trim().isEmpty)
                      _requirementNotice(context, l10n.civilIdOrPassportRequiredError),
                    InputFieldDecoration(
                      labelText: l10n.drivingLicenceNumber,
                      child: CommonTextField(
                        controller: _licence,
                        focusNode: _licenceFocus,
                        hintText: l10n.enterDrivingLicenceNumber,
                        textCapitalization: TextCapitalization.characters,
                        textInputAction: TextInputAction.next,
                        onEditingComplete: () => _focus(_qualificationFocus),
                        errorText: _error(state, SiteSupervisorField.drivingLicence),
                        onChanged: (value) => _change(_input.copyWith(drivingLicence: value)),
                      ),
                    ),
                    _dateField(
                      context,
                      label: l10n.drivingLicenceExpiryDate,
                      controller: _licenceExpiry,
                      isExpiry: true,
                      onChanged: (value) => _change(_input.copyWith(drivingLicenceExpiryDate: value)),
                    ),
                    InputFieldDecoration(
                      labelText: l10n.qualification,
                      child: CommonTextField(
                        controller: _qualification,
                        focusNode: _qualificationFocus,
                        hintText: l10n.enterQualification,
                        textInputAction: TextInputAction.next,
                        onEditingComplete: () => _focus(_experienceFocus),
                        errorText: _error(state, SiteSupervisorField.qualification),
                        onChanged: (value) => _change(_input.copyWith(qualification: value)),
                      ),
                    ),
                    InputFieldDecoration(
                      labelText: l10n.experience,
                      child: CommonTextField(
                        controller: _experience,
                        focusNode: _experienceFocus,
                        hintText: l10n.enterExperience,
                        keyboardType: TextInputType.number,
                        textInputAction: TextInputAction.next,
                        onEditingComplete: () => _focus(_notesFocus),
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        errorText: _error(state, SiteSupervisorField.experience),
                        onChanged: (value) => _change(_input.copyWith(experience: value)),
                      ),
                    ),
                    InputFieldDecoration(
                      labelText: l10n.weekOff,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          color: context.colorScheme.surfaceContainerHighest,
                          borderRadius: ShapeBorderRadius.small,
                        ),
                        child: Padding(
                          padding: const EdgeInsets.all(Spacing.normal),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                l10n.siteSupervisorWeekOffHint,
                                style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurfaceVariant),
                              ),
                              const Gap(Spacing.small),
                              Wrap(
                                spacing: Spacing.small,
                                runSpacing: Spacing.small,
                                children: List.generate(_weekOffDayLabels(l10n).length, (index) {
                                  return InkWell(
                                    onTap: () => cubit.toggleWeekOff(index),
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        SizedBox(
                                          height: 24,
                                          width: 24,
                                          child: Checkbox(
                                            value: input.weekOffDays.contains(index),
                                            side: BorderSide(color: context.colorScheme.onPrimaryContainer, width: 1.5),
                                            activeColor: context.colorScheme.primary,
                                            checkColor: context.colorScheme.onPrimary,
                                            onChanged: (_) => cubit.toggleWeekOff(index),
                                          ),
                                        ),
                                        const Gap(Spacing.xSmall),
                                        Text(_weekOffDayLabels(l10n)[index], style: context.textTheme.bodyMedium),
                                      ],
                                    ),
                                  );
                                }),
                              ),
                              if (_error(state, SiteSupervisorField.weekOffDays) != null) ...[
                                const Gap(Spacing.small),
                                Text(
                                  _error(state, SiteSupervisorField.weekOffDays)!,
                                  style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error),
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
                    ),
                    InputFieldDecoration(
                      labelText: l10n.notes,
                      child: CommonTextField(
                        controller: _notes,
                        focusNode: _notesFocus,
                        hintText: l10n.enterNotes,
                        maxLines: 5,
                        maxLength: 255,
                        keyboardType: TextInputType.multiline,
                        textInputAction: TextInputAction.newline,
                        errorText: _error(state, SiteSupervisorField.notes),
                        onChanged: (value) => _change(_input.copyWith(notes: value)),
                      ),
                    ),
                    InputFieldDecoration(
                      labelText: l10n.siteSupervisorDocument,
                      child: Builder(
                        builder: (context) {
                          final files = <dynamic>[
                            ...state.existingDocuments.map((document) => document.fileUrl ?? ''),
                            ...state.newDocumentPaths,
                          ];
                          if (files.isEmpty) {
                            return CommonTextField(
                              controller: _documents,
                              readOnly: true,
                              hintText: l10n.uploadDocuments,
                              suffixIcon: SvgImageFromAsset(
                                SvgIcons.icnUploadImage,
                                color: context.colorScheme.onSurface,
                                height: 20,
                                width: 20,
                              ),
                              onTap: () => _pickDocuments(context, files.length),
                              textInputAction: TextInputAction.done,
                            );
                          }
                          return BuildFileGrid(
                            selectImageList: files,
                            onDocumentTap: (filePath) {
                              final path = GoRouterState.of(context).uri.path;
                              context.push('$path/document-view', extra: filePath);
                            },
                            onRemoveFile: cubit.removeDocumentAt,
                            onAddMoreDocuments: () => _pickDocuments(context, files.length),
                          );
                        },
                      ),
                    ),
                    const Gap(Spacing.xxxLarge),
                  ],
                ),
              ),
            ),
          ],
        );
      },
    );
  }

  Widget _profilePicker(BuildContext context, SiteSupervisorFormState state) {
    final imageUrl = state.profileImage.isNullOrEmpty
        ? null
        : '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${state.profileImage}';
    return Center(
      child: SizedBox(
        width: 112,
        height: 108,
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            ClipOval(
              child: state.localProfilePath != null
                  ? Image.file(File(state.localProfilePath!), width: 108, height: 108, fit: BoxFit.cover)
                  : imageUrl != null
                  ? NetworkImageBuilder(
                      imageUrl: imageUrl,
                      width: 108,
                      height: 108,
                      fit: BoxFit.cover,
                      placeholderBuilder: (_) => const UserAvatar(),
                    )
                  : const SizedBox(width: 108, height: 108, child: UserAvatar()),
            ),
            Positioned(
              right: 0,
              bottom: 0,
              child: IconButton.filled(
                style: IconButton.styleFrom(
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  minimumSize: const Size(42, 42),
                  padding: const EdgeInsets.all(6),
                  visualDensity: VisualDensity.compact,
                ),
                onPressed: () async {
                  final cubit = context.read<SiteSupervisorFormCubit>();
                  final file = await ImagePicker().pickImage(source: ImageSource.gallery);
                  if (file != null) cubit.setLocalProfile(file.path);
                },
                icon: const Icon(Icons.camera_alt_outlined, size: 20),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _requirementNotice(BuildContext context, String message) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: Spacing.normal,
      children: [
        const Icon(Icons.warning_amber_rounded, size: 22, color: Color(0xFFE61C53)),
        Expanded(
          child: Text(
            message,
            style: context.textTheme.bodyMedium?.copyWith(color: const Color(0xFFE61C53), fontWeight: FontWeight.w500),
          ),
        ),
      ],
    );
  }

  Widget _addressCard(
    BuildContext context, {
    required String title,
    required List<Widget> children,
    bool requiredTitle = false,
  }) {
    return Container(
      decoration: BoxDecoration(
        color: context.colorScheme.onSurface.withValues(alpha: 0.1),
        border: Border.all(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.3)),
        borderRadius: ShapeBorderRadius.small,
      ),
      padding: const EdgeInsets.all(Spacing.small),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: Spacing.medium,
        children: [
          Align(
            alignment: Alignment.centerLeft,
            child: requiredTitle
                ? Text.rich(
                    TextSpan(
                      text: title,
                      style: context.textTheme.titleMedium?.copyWith(color: context.colorScheme.primary),
                      children: [
                        TextSpan(
                          text: ' *',
                          style: context.textTheme.titleMedium?.copyWith(color: context.colorScheme.error),
                        ),
                      ],
                    ),
                  )
                : Text(title, style: context.textTheme.titleMedium?.copyWith(color: context.colorScheme.primary)),
          ),
          ...children,
        ],
      ),
    );
  }

  Widget _dateField(
    BuildContext context, {
    required String label,
    required TextEditingController controller,
    required ValueChanged<String> onChanged,
    String? hintText,
    String? error,
    bool requiredField = false,
    bool isDob = false,
    bool isExpiry = false,
  }) {
    return InputFieldDecoration(
      labelText: label,
      isRequired: requiredField,
      child: CommonTextField(
        controller: controller,
        readOnly: true,
        hintText: hintText ?? context.localizations.selectDate,
        errorText: error,
        textInputAction: TextInputAction.done,
        suffixIcon: Icon(Icons.calendar_month, color: context.colorScheme.onSurface),
        onTap: () => _pickDate(
          context,
          controller: controller,
          isDob: isDob,
          isExpiryDate: isExpiry,
          onChanged: onChanged,
        ),
      ),
    );
  }

  Future<void> _pickDate(
    BuildContext context, {
    required TextEditingController controller,
    required bool isDob,
    required bool isExpiryDate,
    required ValueChanged<String> onChanged,
  }) async {
    final timezone = context.read<CommonRepository>().getCompanyTimeZone();
    final today = getTimezoneCurrentDate(timezone);
    final todayStart = DateTime(today.year, today.month, today.day);
    final firstDate = isExpiryDate ? todayStart : DateTime(1950);
    final maxDate = isDob
        ? DateTime(today.year - 18, today.month, today.day)
        : isExpiryDate
        ? DateTime(today.year + 20, today.month, today.day)
        : DateTime(today.year + 5, 12, 31);

    DateTime initialDate;
    if (controller.text.isNotEmpty) {
      try {
        initialDate = DateFormat('yyyy-MM-dd').parse(controller.text);
      } catch (_) {
        initialDate = isDob ? maxDate : todayStart;
      }
    } else {
      initialDate = isDob ? maxDate : todayStart;
    }
    if (initialDate.isAfter(maxDate)) {
      initialDate = maxDate;
    } else if (initialDate.isBefore(firstDate)) {
      initialDate = firstDate;
    }

    final picked = await showDatePicker(
      context: context,
      initialDate: initialDate,
      firstDate: firstDate,
      lastDate: maxDate,
      initialEntryMode: DatePickerEntryMode.calendarOnly,
    );
    if (picked == null || !context.mounted) return;
    final formattedDate = picked.dateFormat('yyyy-MM-dd');
    controller.text = formattedDate;
    onChanged(formattedDate);
  }

  List<String> _weekOffDayLabels(AppLocalizations l10n) {
    return [l10n.sunday, l10n.monday, l10n.tuesday, l10n.wednesday, l10n.thursday, l10n.friday, l10n.saturday];
  }

  Widget _locationField(
    BuildContext context, {
    required String label,
    required String hint,
    required TextEditingController controller,
    required VoidCallback onTap,
    String? error,
    bool requiredField = false,
    bool enabled = true,
  }) {
    return InputFieldDecoration(
      labelText: label,
      isRequired: requiredField,
      child: CommonTextField(
        controller: controller,
        readOnly: true,
        enabled: enabled,
        hintText: hint,
        errorText: error,
        textInputAction: TextInputAction.done,
        onTap: enabled ? onTap : null,
      ),
    );
  }

  Future<void> _openLocationList(
    BuildContext context, {
    required List<String> items,
    required String title,
    required String selected,
    required TextEditingController controller,
    required Future<void> Function(String name) onSelected,
  }) async {
    final path = GoRouterState.of(context).uri.path;
    final value = await context.push(
      '$path/common-list',
      extra: CommonListArgs(data: items, title: title, selectedItem: selected),
    );
    if (value == null || !context.mounted) return;
    final name = value.toString();
    controller.text = name;
    await onSelected(name);
  }

  void _pickDocuments(BuildContext context, int currentFileCount) {
    onPickDocuments(
      context,
      currentFileCount: currentFileCount,
      maxFilesCount: 6,
      onFilesPicked: (files) {
        final paths = files.map(_pickedDocumentPath).whereType<String>().toList();
        if (paths.isEmpty || !context.mounted) return;
        context.read<SiteSupervisorFormCubit>().addDocuments(paths);
      },
    );
  }

  String? _pickedDocumentPath(dynamic file) {
    if (file is String) return file.isEmpty ? null : file;
    if (file is XFile) return file.path;
    if (file is PlatformFile) return file.path;
    return null;
  }
}

String? siteSupervisorErrorText(AppLocalizations l10n, SiteSupervisorErrorCode? code) {
  return switch (code) {
    null => null,
    SiteSupervisorErrorCode.required => l10n.required,
    SiteSupervisorErrorCode.nameLength => l10n.nameLength,
    SiteSupervisorErrorCode.nameLetters => l10n.nameOnlyLetters,
    SiteSupervisorErrorCode.emailInvalid => l10n.emailInvalid,
    SiteSupervisorErrorCode.emailOrMobile => l10n.mobileOrEmailRequiredError,
    SiteSupervisorErrorCode.mobileLength => l10n.errorMobileInvalidFormat,
    SiteSupervisorErrorCode.passwordLength => l10n.passwordLength,
    SiteSupervisorErrorCode.passwordComplexity => l10n.passwordComplexity,
    SiteSupervisorErrorCode.supervisorNumberFormat => l10n.supervisorNumberFormat,
    SiteSupervisorErrorCode.dateOfBirthPast => l10n.dateOfBirthPast,
    SiteSupervisorErrorCode.joinDateInvalid => l10n.joinDateInvalid,
    SiteSupervisorErrorCode.addressLength => l10n.addressLength,
    SiteSupervisorErrorCode.civilIdFormat => l10n.civilIdFormat,
    SiteSupervisorErrorCode.civilOrPassport => l10n.civilIdOrPassportRequiredError,
    SiteSupervisorErrorCode.civilExpiryRequired => l10n.civilIdExpiryRequired,
    SiteSupervisorErrorCode.passportFormat => l10n.passportFormat,
    SiteSupervisorErrorCode.passportExpiryRequired => l10n.passportExpiryRequired,
    SiteSupervisorErrorCode.drivingLicenceFormat => l10n.drivingLicenceFormat,
    SiteSupervisorErrorCode.qualificationLength => l10n.qualificationLength,
    SiteSupervisorErrorCode.experienceRange => l10n.experienceRange,
    SiteSupervisorErrorCode.notesLength => l10n.notesLength,
    SiteSupervisorErrorCode.heightFormat => l10n.heightFormat,
    SiteSupervisorErrorCode.weightFormat => l10n.weightFormat,
    SiteSupervisorErrorCode.weekOffMax => l10n.weekOffDaysMax,
  };
}

class _SiteSupervisorPrerequisiteBanner extends StatelessWidget {
  const _SiteSupervisorPrerequisiteBanner({required this.isAddMode});

  final bool isAddMode;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final errorColor = colorScheme.error;
    final bodyStyle = context.textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface);
    final titleStyle = context.textTheme.bodyMedium?.copyWith(color: errorColor, fontWeight: FontWeight.w700);

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(Spacing.normal),
      decoration: BoxDecoration(
        color: colorScheme.errorContainer.withValues(alpha: 0.1),
        borderRadius: ShapeBorderRadius.medium,
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(Icons.warning_amber_rounded, color: errorColor, size: 28),
          const Gap(Spacing.xSmall),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(l10n.guardPrerequisiteBannerTitle, style: titleStyle),
                const Gap(Spacing.small),
                Text(
                  isAddMode ? l10n.siteSupervisorPrerequisiteBannerIntro : l10n.siteSupervisorPrerequisiteBannerIntroEdit,
                  style: bodyStyle,
                ),
                const Gap(Spacing.small),
                Padding(
                  padding: const EdgeInsets.only(left: Spacing.xSmall),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Padding(
                        padding: const EdgeInsets.only(top: 7),
                        child: Container(
                          width: 6,
                          height: 6,
                          decoration: BoxDecoration(color: errorColor, shape: BoxShape.circle),
                        ),
                      ),
                      const Gap(Spacing.small),
                      Expanded(child: Text(l10n.guardPrerequisiteAddLeavePolicy, style: bodyStyle)),
                    ],
                  ),
                ),
                const Gap(Spacing.small),
                Text(
                  isAddMode
                      ? l10n.siteSupervisorPrerequisiteBannerFooter
                      : l10n.siteSupervisorPrerequisiteBannerFooterEdit,
                  style: bodyStyle,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

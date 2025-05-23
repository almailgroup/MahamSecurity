import 'package:common_extensions/common_extensions.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/model/guard_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_drop_down.dart';
import 'package:security_saas/src/presentation/components/common_input_field.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/mobile_number_field.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_state.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/form_inputs/mobile.dart';
import 'package:security_saas/src/utils/log.dart';
import 'package:security_saas/src/utils/permission_delegate.dart';

import '../../../../../home/security/widgets/widgets.dart';

class GuardEntryForm extends StatefulWidget {
  const GuardEntryForm({super.key});

  @override
  State<GuardEntryForm> createState() => _GuardEntryFormState();
}

class _GuardEntryFormState extends State<GuardEntryForm> {
  late final TextEditingController _firstNameController;
  late final TextEditingController _lastNameController;
  late final TextEditingController _emailController;
  late final MobileNumberController _mobileNumberController;
  late final TextEditingController _passwordController;
  late final TextEditingController _dateOfBirthController;
  late final TextEditingController _heightController;
  late final TextEditingController _weightController;
  late final TextEditingController _joinDateController;
  late final TextEditingController _notesController;
  late final TextEditingController _locationController;
  late final TextEditingController _guardDocumentsController;

  late final FocusNode _firstNameFocusNode;
  late final FocusNode _lastNameFocusNode;
  late final FocusNode _emailFocusNode;
  late final FocusNode _mobileFocusNode;
  late final FocusNode _passwordFocusNode;
  late final FocusNode _genderFocusNode;
  late final FocusNode _dateOfBirthFocusNode;
  late final FocusNode _heightFocusNode;
  late final FocusNode _weightFocusNode;
  late final FocusNode _joinDateFocusNode;
  late final FocusNode _notesFocusNode;
  late final FocusNode _locationFocusNode;
  late final FocusNode _guardDocumentsFocusNode;

  @override
  void initState() {
    super.initState();
    final state = context.read<GuardEntryCubit>().state;
    _firstNameController = TextEditingController(text: state.firstName.value);
    _lastNameController = TextEditingController(text: state.lastName.value);
    _emailController = TextEditingController(text: state.emailAddress.value);
    _passwordController = TextEditingController(text: state.password.value);
    _dateOfBirthController = TextEditingController(text: state.dateOfBirth.value);
    _mobileNumberController = MobileNumberController(text: state.mobile.value);
    _heightController = TextEditingController(text: state.height.value);
    _weightController = TextEditingController(text: state.weight.value);
    _joinDateController = TextEditingController(text: state.joinDate.value);
    _notesController = TextEditingController(text: state.notes.value);
    _locationController = TextEditingController(text: state.notes.value);
    _guardDocumentsController = TextEditingController(text: state.notes.value);

    _firstNameFocusNode = FocusNode();
    _lastNameFocusNode = FocusNode();
    _emailFocusNode = FocusNode();
    _mobileFocusNode = FocusNode();
    _passwordFocusNode = FocusNode();
    _genderFocusNode = FocusNode();
    _dateOfBirthFocusNode = FocusNode();
    _heightFocusNode = FocusNode();
    _weightFocusNode = FocusNode();
    _joinDateFocusNode = FocusNode();
    _notesFocusNode = FocusNode();
    _locationFocusNode = FocusNode();
    _guardDocumentsFocusNode = FocusNode();
  }

  @override
  void dispose() {
    _firstNameController.dispose();
    _lastNameController.dispose();
    _mobileNumberController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    _heightController.dispose();
    _weightController.dispose();
    _joinDateController.dispose();
    _notesController.dispose();
    _locationController.dispose();
    _guardDocumentsController.dispose();

    _firstNameFocusNode.dispose();
    _lastNameFocusNode.dispose();
    _mobileFocusNode.dispose();
    _passwordFocusNode.dispose();
    _dateOfBirthFocusNode.dispose();
    _genderFocusNode.dispose();
    _heightFocusNode.dispose();
    _weightFocusNode.dispose();
    _joinDateFocusNode.dispose();
    _notesFocusNode.dispose();
    _locationFocusNode.dispose();
    _guardDocumentsFocusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    List<String> genderList = ['Male', 'Female', 'Other'];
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
                labelText: localizations.firstName,
                child: BlocSelector<GuardEntryCubit, GuardEntryState, UserNameInput>(
                  selector: (state) => state.firstName,
                  builder: (context, userName) {
                    return CommonTextField(
                      controller: _firstNameController,
                      focusNode: _firstNameFocusNode,
                      hintText: localizations.enterFirstName,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<GuardEntryCubit>().onFirstNameChanged(value),
                      onEditingComplete: () => _lastNameFocusNode.requestFocus(),
                      errorText: userName.displayError?.getErrorMessage(context),
                    );
                  },
                ),
              ),

              ///last name
              InputFieldDecoration(
                labelText: localizations.lastName,
                child: BlocSelector<GuardEntryCubit, GuardEntryState, UserNameInput>(
                  selector: (state) => state.lastName,
                  builder: (context, userName) {
                    return CommonTextField(
                      controller: _lastNameController,
                      focusNode: _lastNameFocusNode,
                      hintText: localizations.enterLastName,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<GuardEntryCubit>().onLastNameChanged(value),
                      onEditingComplete: () => _emailFocusNode.requestFocus(),
                      errorText: userName.displayError?.getErrorMessage(context),
                    );
                  },
                ),
              ),

              ///email address
              InputFieldDecoration(
                labelText: localizations.emailAddress,
                child: BlocSelector<GuardEntryCubit, GuardEntryState, EmailAddressInput>(
                  selector: (state) => state.emailAddress,
                  builder: (context, emailAddress) {
                    return CommonTextField(
                      controller: _emailController,
                      focusNode: _emailFocusNode,
                      hintText: localizations.enterYourEmailAddress,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<GuardEntryCubit>().onEmailChanged(value),
                      onEditingComplete: () => _mobileFocusNode.requestFocus(),
                      errorText: emailAddress.displayError?.getErrorMessage(context),
                    );
                  },
                ),
              ),

              ///mobile number
              InputFieldDecoration(
                labelText: localizations.mobileNumber,
                child: BlocSelector<GuardEntryCubit, GuardEntryState, MobileInput>(
                  selector: (state) => state.mobile,
                  builder: (context, mobileInput) {
                    return MobileNumberField(
                      isMobileField: true,
                      controller: _mobileNumberController,
                      mobileFocus: _mobileFocusNode,
                      keyboardType: TextInputType.number,
                      hintText: localizations.enterMobileNumber,
                      onEditingComplete: () => _passwordFocusNode.requestFocus(),
                      onFieldSubmitted: (_) => _passwordFocusNode.requestFocus(),
                      onChanged:
                          (value) => context.read<GuardEntryCubit>().onMobileChanged(
                            value,
                            _mobileNumberController.country.phoneDetail,
                          ),
                      errorText: mobileInput.displayError?.getErrorMessage(context),
                      inputFormatter: [FilteringTextInputFormatter.digitsOnly],
                    );
                  },
                ),
              ),

              ///password
              InputFieldDecoration(
                labelText: localizations.password,
                child: BlocSelector<GuardEntryCubit, GuardEntryState, PasswordInput>(
                  selector: (state) => state.password,
                  builder: (context, password) {
                    return CommonTextField(
                      controller: _passwordController,
                      focusNode: _passwordFocusNode,
                      hintText: localizations.enterYourPassword,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<GuardEntryCubit>().onPasswordChanged(value),
                      onEditingComplete: () => _genderFocusNode.requestFocus(),
                      errorText: password.displayError?.getErrorMessage(context),
                    );
                  },
                ),
              ),

              ///gender
              InputFieldDecoration(
                labelText: localizations.gender,
                child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                  selector: (state) => state.gender,
                  builder: (context, gender) {
                    return CustomDropDown(
                      items: genderList,
                      focus: _genderFocusNode,
                      value: gender.value,
                      onChanged: (value) {
                        context.read<GuardEntryCubit>().onGenderChanged(value ?? '');
                      },
                      hintText: localizations.pleaseSelectVehicleType,
                    );
                  },
                ),
              ),

              ///date of birth
              InputFieldDecoration(
                labelText: localizations.dateOfBirth,
                child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                  selector: (state) => state.dateOfBirth,
                  builder: (context, dateOfBirth) {
                    return CommonTextField(
                      controller: _dateOfBirthController,
                      hintText: localizations.dateOfBirth,
                      readOnly: true,
                      suffixIcon: const Icon(Icons.calendar_month),
                      onTap: () async {
                        await pickDate(
                          context: context,
                          controller: _dateOfBirthController,
                          isDob: true,
                          onChanged: (date) {
                            context.read<GuardEntryCubit>().onDateOfBirthChanged(date);
                          },
                        );
                      },
                      onChanged: (value) => context.read<GuardEntryCubit>().onDateOfBirthChanged(value),
                    );
                  },
                ),
              ),

              ///height weight
              Row(
                spacing: Spacing.medium,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  ///height
                  Flexible(
                    child: InputFieldDecoration(
                      labelText: localizations.height,
                      child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                        selector: (state) => state.height,
                        builder: (context, height) {
                          return CommonTextField(
                            controller: _heightController,
                            focusNode: _heightFocusNode,
                            hintText: localizations.enterHeight,
                            textInputAction: TextInputAction.next,
                            onChanged: (value) => context.read<GuardEntryCubit>().onHeightChanged(value),
                            onEditingComplete: () => _weightFocusNode.requestFocus(),
                            errorText: height.displayError?.getErrorMessage(context),
                          );
                        },
                      ),
                    ),
                  ),

                  ///weight
                  Flexible(
                    child: InputFieldDecoration(
                      labelText: localizations.weight,
                      child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                        selector: (state) => state.weight,
                        builder: (context, password) {
                          return CommonTextField(
                            controller: _weightController,
                            focusNode: _weightFocusNode,
                            hintText: localizations.enterWeight,
                            textInputAction: TextInputAction.next,
                            onChanged: (value) => context.read<GuardEntryCubit>().onWeightChanged(value),
                            onEditingComplete: () => _genderFocusNode.requestFocus(),
                            errorText: password.displayError?.getErrorMessage(context),
                          );
                        },
                      ),
                    ),
                  ),
                ],
              ),

              ///date of birth
              InputFieldDecoration(
                labelText: localizations.joinDate,
                child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                  selector: (state) => state.joinDate,
                  builder: (context, joinDate) {
                    return CommonTextField(
                      controller: _joinDateController,
                      hintText: localizations.hintJoinDate,
                      readOnly: true,
                      suffixIcon: const Icon(Icons.calendar_month),
                      onTap: () async {
                        await pickDate(
                          context: context,
                          controller: _joinDateController,
                          isDob: false,
                          onChanged: (date) {
                            context.read<GuardEntryCubit>().onJoinDateChanged(date);
                          },
                        );
                      },
                      onChanged: (value) => context.read<GuardEntryCubit>().onDateOfBirthChanged(value),
                    );
                  },
                ),
              ),
              InputFieldDecoration(
                labelText: localizations.gender,
                child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                  selector: (state) => state.gender,
                  builder: (context, gender) {
                    return CustomDropDown(
                      items: genderList,
                      focus: _genderFocusNode,
                      value: gender.value,
                      onChanged: (value) {
                        context.read<GuardEntryCubit>().onGenderChanged(value ?? '');
                      },
                      hintText: localizations.pleaseSelectVehicleType,
                    );
                  },
                ),
              ),

              ///location
              InputFieldDecoration(
                labelText: localizations.location,
                child: CommonTextField(
                  onTap: () {
                    locationPermission(context, () {
                      context.push('${context.currentPath}/location-view').then((value) {
                        if (value != null && value is Map<String, dynamic>) {
                          final data = value;

                          _locationController.text = data['fullAddress'].toString() ?? '';
                          final double lat = (data['latitude'] as num).toDouble();
                          final double lng = (data['longitude'] as num).toDouble();

                          context.read<GuardEntryCubit>().setLatLong(LatLng(lat, lng));
                        }
                      });
                    });
                  },
                  readOnly: true,
                  focusNode: _locationFocusNode,
                  onEditingComplete: () => FocusScope.of(context).requestFocus(_passwordFocusNode),
                  textInputAction: TextInputAction.next,
                  fillColor: context.colorScheme.surfaceContainerHighest,
                  controller: _locationController,
                  hintText: localizations.pleaseSelectLocation,
                  suffixIcon: IconButton(
                    onPressed: () {
                      locationPermission(context, () {
                        context.push('${context.currentPath}/location-view').then((value) {
                          if (value != null && value is Map<String, dynamic>) {
                            final data = value;

                            _locationController.text = data['fullAddress'].toString() ?? '';
                            final double lat = (data['latitude'] as num).toDouble();
                            final double lng = (data['longitude'] as num).toDouble();

                            context.read<GuardEntryCubit>().setLatLong(LatLng(lat, lng));
                          }
                        });
                      });
                    },
                    icon: SvgImageFromAsset(SvgIcons.location, color: context.colorScheme.onSurfaceVariant),
                  ),
                ),
              ),
              InputFieldDecoration(
                labelText: localizations.notes,
                child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                  selector: (state) => state.notes,
                  builder: (context, notes) {
                    return CommonTextField(
                      controller: _notesController,
                      focusNode: _notesFocusNode,
                      hintText: localizations.enterNotes,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<GuardEntryCubit>().onNotesChanged(value),
                      onEditingComplete: () => _guardDocumentsFocusNode.requestFocus(),
                      errorText: notes.displayError?.getErrorMessage(context),
                    );
                  },
                ),
              ),

              ///documents
              InputFieldDecoration(
                labelText: 'Guard Documents',
                child: BlocSelector<GuardEntryCubit, GuardEntryState, List<GuardDocument>>(
                  selector: (state) => state.guardDocuments,
                  builder: (context, guardDocuments) {
                    return CommonTextField(
                      controller: _guardDocumentsController,
                      focusNode: _guardDocumentsFocusNode,
                      readOnly: true,
                      hintText: 'Please select documents',
                      onTap: () async {
                        storagePermission(context, () async {
                          List<PlatformFile>? files = await pickFiles(
                            allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp'],
                            allowMultiple: true,
                            maxFilesCount: 10,
                            maxFileSizeMb: 30,
                          );
                          // _guardDocumentsController.text=(files![0].path ?? '').toString();
                          Log.debug('Files after picking $files');
                        });
                      },
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<GuardEntryCubit>().onNotesChanged(value),
                      onEditingComplete: () => _lastNameFocusNode.requestFocus(),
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

  Future<void> pickDate({
    required BuildContext context,
    required TextEditingController controller,
    required bool isDob,
    required void Function(String formattedDate) onChanged,
  }) async {
    final today = DateTime.now();

    // Set max date: if DOB, user must be 18+, else allow today
    final maxDate = isDob ? DateTime(today.year - 18, today.month, today.day) : today;

    final firstDate = DateTime(1950);

    DateTime initialDate;
    if (controller.text.isNotEmpty) {
      try {
        initialDate = DateFormat('dd/MM/yyyy').parse(controller.text);
      } catch (_) {
        initialDate = maxDate;
      }
    } else {
      initialDate = maxDate;
    }

    // Clamp to valid range
    if (initialDate.isAfter(maxDate)) {
      initialDate = maxDate;
    } else if (initialDate.isBefore(firstDate)) {
      initialDate = firstDate;
    }

    final DateTime? dateTime = await showDatePicker(
      context: context,
      initialDate: initialDate,
      firstDate: firstDate,
      lastDate: maxDate,
      initialEntryMode: DatePickerEntryMode.calendarOnly,
    );

    if (dateTime != null) {
      final formattedDate = dateTime.dateFormat();
      controller.text = formattedDate;

      if (context.mounted) {
        onChanged(formattedDate);
      }
    }
  }

  Future<List<PlatformFile>?> pickFiles({
    int? maxFilesCount,
    int? maxFileSizeMb,
    List<String>? allowedExtensions,
    bool allowMultiple = false,
  }) async {
    final defaultMaxFileSizeMb = maxFileSizeMb ?? 30;
    final defaultMaxFilesCount = maxFilesCount ?? 10;
    final defaultAllowedFileExtensions =
        (allowedExtensions?.isNotEmpty ?? false) ? allowedExtensions : ['pdf', 'jpeg', 'jpg', 'png', 'webp'];

    FilePickerResult? result = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowMultiple: true,
      allowedExtensions: defaultAllowedFileExtensions,
      withData: true,
      allowCompression: true,
    );

    if (result == null) return null;

    List<PlatformFile> unsupportedFiles = [];
    List<PlatformFile> overSizedFiles = [];
    List<PlatformFile> validFiles = [];

    for (final file in result.files) {
      final fileExtension = file.extension?.toLowerCase();
      if (!(defaultAllowedFileExtensions ?? []).contains(fileExtension)) {
        unsupportedFiles.add(file);
      } else if (file.size / (1024 * 1024) >= defaultMaxFileSizeMb) {
        overSizedFiles.add(file);
      } else if (file.bytes != null) {
        validFiles.add(file);
      }
    }

    // Manual Validation for Unsupported type
    if (unsupportedFiles.isNotEmpty && context.mounted) {
      showErrorMessage(
        context: context,
        content: 'context.localizations.someFilesWereNotAddedBecauseTheyAreOfUnsupported',
      );
    }

    // Validation for max file size
    if (overSizedFiles.isNotEmpty && context.mounted) {
      showErrorMessage(
        context: context,
        content: 'context.localizations.someFilesWereNotAddedBecauseTheyExceededTheSize(defaultMaxFileSizeMb)',
      );
    }

    // Validation for max file count
    if (validFiles.length > defaultMaxFilesCount && context.mounted) {
      validFiles = validFiles.take(defaultMaxFilesCount).toList();
      showErrorMessage(
        context: context,
        content: 'context.localizations.youCanSelectAMaximumOfMaxFilesCountFiles(defaultMaxFilesCount)',
      );
    }
    if (validFiles.isNullOrEmpty) return null;

    return validFiles;
  }

  Future<void> storagePermission(BuildContext context, VoidCallback onTap) async {
    final permissionDelegate = StoragePermissionDelegate(context);
    bool hasPermission = await permissionDelegate.hasPermission;
    if (!hasPermission) {
      permissionDelegate.showPermissionDeniedAlert();
      return;
    }
    if (hasPermission) onTap.call();
  }
}

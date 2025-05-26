import 'package:common_extensions/common_extensions.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/data/model/guard_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_drop_down.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/mobile_number_field.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/widgets/widgets.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/form_inputs/mobile.dart';
import 'package:security_saas/src/utils/log.dart';
import 'package:security_saas/src/utils/permission_delegate.dart';

class GuardEntryForm extends StatefulWidget {
  final GuardResponseData args;

  const GuardEntryForm({super.key, required this.args});

  @override
  State<GuardEntryForm> createState() => _GuardEntryFormState();
}

class _GuardEntryFormState extends State<GuardEntryForm> {
  late final TextEditingController _fullNameController;
  late final TextEditingController _emailController;
  late final MobileNumberController _mobileNumberController;
  late final TextEditingController _passwordController;
  late final TextEditingController _dateOfBirthController;
  late final TextEditingController _heightController;
  late final TextEditingController _weightController;
  late final TextEditingController _joinDateController;
  late final TextEditingController _notesController;

  // late final TextEditingController _locationController;
  late final TextEditingController _guardDocumentsController;

  late final FocusNode _fullNameFocusNode;
  late final FocusNode _emailFocusNode;
  late final FocusNode _mobileFocusNode;
  late final FocusNode _passwordFocusNode;
  late final FocusNode _genderFocusNode;
  late final FocusNode _dateOfBirthFocusNode;
  late final FocusNode _heightFocusNode;
  late final FocusNode _weightFocusNode;
  late final FocusNode _joinDateFocusNode;
  late final FocusNode _notesFocusNode;

  // late final FocusNode _locationFocusNode;
  late final FocusNode _guardDocumentsFocusNode;
  late final FocusNode _guardTypeFocusNode;

  @override
  void initState() {
    super.initState();
    final state = context.read<GuardEntryCubit>().state;
    /* _fullNameController = TextEditingController(
      text: widget.args.id.isNullOrEmpty ? state.fullName.value : widget.args.name,
    );
    _emailController = TextEditingController(text: state.emailAddress.value);
    _passwordController = TextEditingController(text: state.password.value);
    _dateOfBirthController = TextEditingController(text: state.dateOfBirth.value);
    _mobileNumberController = MobileNumberController(text: state.mobile.value);
    _heightController = TextEditingController(text: state.height.value);
    _weightController = TextEditingController(text: state.weight.value);
    _joinDateController = TextEditingController(text: state.joinDate.value);
    _notesController = TextEditingController(text: state.notes.value);
    // _locationController = TextEditingController(text: state.notes.value);*/
    _guardDocumentsController = TextEditingController(text: state.notes.value);
    final isEdit = !widget.args.id.isNullOrEmpty;
    Log.debug('is Edit hehe $isEdit ${widget.args.id} ${widget.args.name}');

    // Initialize controllers with edit data or fallback to state
    _fullNameController = TextEditingController(text: isEdit ? widget.args.name : state.fullName.value);
    _emailController = TextEditingController(text: isEdit ? widget.args.email : state.emailAddress.value);
    _passwordController = TextEditingController(
      text: isEdit ? '' : state.password.value, // Usually password isn't pre-filled in edit
    );
    _mobileNumberController = MobileNumberController(text: isEdit ? widget.args.mobile : state.mobile.value);
    _dateOfBirthController = TextEditingController(
      text: isEdit ? (widget.args.guard?.dateOfBirth?.toLocalString('yyyy-MM-dd')) : state.dateOfBirth.value,
    );
    _heightController = TextEditingController(text: isEdit ? widget.args.guard?.height : state.height.value);
    _weightController = TextEditingController(text: isEdit ? widget.args.guard?.weight : state.weight.value);
    _joinDateController = TextEditingController(
      text: isEdit ? widget.args.guard?.joinDate?.toLocalString('yyyy-MM-dd') : state.joinDate.value,
    );
    _notesController = TextEditingController(text: isEdit ? widget.args.guard?.notes : state.notes.value);

    _fullNameFocusNode = FocusNode();
    _emailFocusNode = FocusNode();
    _mobileFocusNode = FocusNode();
    _passwordFocusNode = FocusNode();
    _genderFocusNode = FocusNode();
    _dateOfBirthFocusNode = FocusNode();
    _heightFocusNode = FocusNode();
    _weightFocusNode = FocusNode();
    _joinDateFocusNode = FocusNode();
    _notesFocusNode = FocusNode();
    // _locationFocusNode = FocusNode();
    _guardDocumentsFocusNode = FocusNode();
    _guardTypeFocusNode = FocusNode();
  }

  @override
  void dispose() {
    _fullNameController.dispose();
    _mobileNumberController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    _heightController.dispose();
    _weightController.dispose();
    _joinDateController.dispose();
    _notesController.dispose();
    // _locationController.dispose();
    _guardDocumentsController.dispose();

    _fullNameFocusNode.dispose();
    _mobileFocusNode.dispose();
    _passwordFocusNode.dispose();
    _dateOfBirthFocusNode.dispose();
    _genderFocusNode.dispose();
    _heightFocusNode.dispose();
    _weightFocusNode.dispose();
    _joinDateFocusNode.dispose();
    _notesFocusNode.dispose();
    // _locationFocusNode.dispose();
    _guardDocumentsFocusNode.dispose();
    _guardTypeFocusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    List<String> genderList = ['Male', 'Female', 'Other'];
    /*final cubit = context.read<GuardEntryCubit>();
    final state = context.read<GuardEntryCubit>().state;*/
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
                child: BlocSelector<GuardEntryCubit, GuardEntryState, UserNameInput>(
                  selector: (state) => state.fullName,
                  builder: (context, userName) {
                    return CommonTextField(
                      controller: _fullNameController,
                      focusNode: _fullNameFocusNode,
                      hintText: localizations.enterFirstName,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<GuardEntryCubit>().onFirstNameChanged(value),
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
              if (widget.args.id.isNullOrEmpty) ...[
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
                        onEditingComplete: () => _guardTypeFocusNode.requestFocus(),
                        errorText: password.displayError?.getErrorMessage(context),
                      );
                    },
                  ),
                ),
              ],

              ///gender
              InputFieldDecoration(
                labelText: 'Guard Type',
                child: BlocSelector<
                  GuardEntryCubit,
                  GuardEntryState,
                  ({ExtraInput guardType, List<dynamic> guardTypeList})
                >(
                  selector: (state) => (guardType: state.guardType, guardTypeList: state.guardTypeList),

                  builder: (context, value) {
                    final guardType = value.guardType;
                    final guardTypeList = value.guardTypeList;
                    final items =
                        guardTypeList.map((e) => e.title?.toString() ?? '').where((title) => title.isNotEmpty).toList();
                    Log.debug('guardType ${guardTypeList.length}');
                    return CustomDropDown(
                      key: ValueKey(items.length),
                      items: items,
                      focus: _guardTypeFocusNode,
                      value: guardType.value,
                      onChanged: (value) {
                        context.read<GuardEntryCubit>().onGuardTypeChanged(value ?? '');
                        _genderFocusNode.requestFocus();
                      },
                      hintText: 'Select Guard Type',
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
                        _dateOfBirthFocusNode.requestFocus();
                        context.read<GuardEntryCubit>().onGenderChanged(value ?? '');
                      },
                      hintText: 'Select Gender',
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
                      focusNode: _dateOfBirthFocusNode,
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
                            _heightFocusNode.requestFocus();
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
                            keyboardType: TextInputType.number,
                            textInputAction: TextInputAction.next,
                            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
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
                            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                            textInputAction: TextInputAction.next,
                            keyboardType: TextInputType.number,
                            onChanged: (value) => context.read<GuardEntryCubit>().onWeightChanged(value),
                            onEditingComplete: () => _joinDateFocusNode.requestFocus(),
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
                      focusNode: _joinDateFocusNode,
                      suffixIcon: const Icon(Icons.calendar_month),
                      onTap: () async {
                        await pickDate(
                          context: context,
                          controller: _joinDateController,
                          isDob: false,
                          onChanged: (date) {
                            context.read<GuardEntryCubit>().onJoinDateChanged(date);
                            _notesFocusNode.requestFocus();
                          },
                        );
                      },
                      onChanged: (value) => context.read<GuardEntryCubit>().onDateOfBirthChanged(value),
                    );
                  },
                ),
              ),

              ///location
              ///do not remove this comment, can be used in future
              /*InputFieldDecoration(
                labelText: localizations.location,
                child: CommonTextField(
                  onTap: () {
                    locationPermission(context, () {
                      context.push('${context.currentPath}/location-view').then((value) {
                        if (value != null && value is Map<String, dynamic>) {
                          final data = value;
                          Log.debug('Datra at location ${data['fullAddress'].toString()}');
                          if (context.mounted) {
                            context.read<GuardEntryCubit>().onLocationChanged(data['fullAddress'].toString());
                          }
                          final double lat = (data['latitude'] as num).toDouble();
                          final double lng = (data['longitude'] as num).toDouble();
                          if (context.mounted) {
                            context.read<GuardEntryCubit>().setLatLong(LatLng(lat, lng));
                          }
                          _notesFocusNode.requestFocus();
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
                            Log.debug('Datra at location ${data['fullAddress'].toString()}');

                            if (context.mounted) {
                              context.read<GuardEntryCubit>().onLocationChanged(data['fullAddress'].toString());
                            }
                            final double lat = (data['latitude'] as num).toDouble();
                            final double lng = (data['longitude'] as num).toDouble();
                            if (context.mounted) {
                              context.read<GuardEntryCubit>().setLatLong(LatLng(lat, lng));
                            }
                          }
                        });
                      });
                      _notesFocusNode.requestFocus();
                    },
                    icon: SvgImageFromAsset(SvgIcons.location, color: context.colorScheme.onSurfaceVariant),
                  ),
                ),
              ),*/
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
              BlocSelector<GuardEntryCubit, GuardEntryState, List<dynamic>>(
                selector: (state) => state.filePathList,
                builder: (context, filePathList) {
                  return InputFieldDecoration(
                    labelText: 'Guard Documents',
                    child:
                        filePathList.isNotEmpty
                            ? BuildFileGrid(
                              onAddMoreDocuments: () {
                                storagePermission(context, () async {
                                  List<dynamic>? files = await pickFiles(
                                    allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp', 'pdf'],
                                    allowMultiple: true,
                                    maxFilesCount: 10,
                                    maxFileSizeMb: 30,
                                  );
                                  if (context.mounted) {
                                    context.read<GuardEntryCubit>().addToFiles(files!);
                                  }
                                  Log.debug('Files after picking $files');
                                });
                              },
                            )
                            : CommonTextField(
                              controller: _guardDocumentsController,
                              focusNode: _guardDocumentsFocusNode,
                              readOnly: true,
                              hintText: 'Upload documents',
                              suffixIcon: SvgImageFromAsset(
                                SvgIcons.imageUpload,
                                color: context.colorScheme.onSurfaceVariant,
                                height: 20,
                                width: 20,
                              ),
                              onTap: () async {
                                storagePermission(context, () async {
                                  List<dynamic>? files = await pickFiles(
                                    allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp'],
                                    allowMultiple: true,
                                    maxFilesCount: 10,
                                    maxFileSizeMb: 30,
                                  );
                                  if (context.mounted && (files ?? []).isNotEmpty) {
                                    context.read<GuardEntryCubit>().addToFiles(files!);
                                  }
                                  Log.debug('Files after picking $files');
                                });
                              },
                              textInputAction: TextInputAction.done,
                              onChanged: (value) => context.read<GuardEntryCubit>().onNotesChanged(value),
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

  Future<void> pickDate({
    required BuildContext context,
    required TextEditingController controller,
    required bool isDob,
    required void Function(String formattedDate) onChanged,
  }) async {
    final today = DateTime.now();

    final firstDate = isDob ? DateTime(1950) : DateTime.now();

    final maxDate =
        isDob
            ? DateTime(today.year - 18, today.month, today.day) // 18+ for DOB
            : DateTime(2100, 1, 1); // Future allowed for join date

    DateTime initialDate;
    if (controller.text.isNotEmpty) {
      try {
        initialDate = DateFormat('yyyy-MM-dd').parse(controller.text);
      } catch (_) {
        initialDate = isDob ? maxDate : today;
      }
    } else {
      initialDate = isDob ? maxDate : today;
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
      final formattedDate = dateTime.dateFormat('yyyy-MM-dd');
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
    if (unsupportedFiles.isNotEmpty && mounted) {
      showErrorMessage(
        context: context,
        content: 'context.localizations.someFilesWereNotAddedBecauseTheyAreOfUnsupported',
      );
    }

    // Validation for max file size
    if (overSizedFiles.isNotEmpty && mounted) {
      showErrorMessage(
        context: context,
        content: 'context.localizations.someFilesWereNotAddedBecauseTheyExceededTheSize(defaultMaxFileSizeMb)',
      );
    }

    // Validation for max file count
    if (validFiles.length > defaultMaxFilesCount && mounted) {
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

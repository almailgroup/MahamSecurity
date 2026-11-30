import 'dart:io';

import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/environment/environment.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/guard.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_entry/logic/visitor_entry_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_entry/logic/visitor_entry_state.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/input_formatters.dart';
import 'package:security_saas/src/utils/vehicle_number_scanner_helper.dart';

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
  late final TextEditingController _emailController;
  late final TextEditingController _purposeController;
  late final TextEditingController _civilIdController;
  late final TextEditingController _passportNumberController;
  late final TextEditingController _notesController;

  late final FocusNode _firstNameFocusNode;
  late final FocusNode _checkInFocusNode;
  late final FocusNode _checkInTimeFocusNode;
  late final FocusNode _checkOutFocusNode;
  late final FocusNode _checkOutTimeFocusNode;
  late final FocusNode _mobileFocusNode;
  late final FocusNode _emailFocusNode;
  late final FocusNode _purposeFocusNode;
  late final FocusNode _civilIdFocusNode;
  late final FocusNode _passportNumberFocusNode;
  late final FocusNode _civilIdImageFocusNode;
  late final FocusNode _passportImageFocusNode;
  late final FocusNode _firstVehicleNumberFocusNode;
  late final FocusNode _notesFocusNode;

  final GlobalKey _vehiclesSectionKey = GlobalKey();
  bool _showVehicleErrors = false;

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
    _emailController = TextEditingController(text: isAdd ? '' : state.email.value);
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
    _emailFocusNode = FocusNode();
    _purposeFocusNode = FocusNode();
    _civilIdFocusNode = FocusNode();
    _passportNumberFocusNode = FocusNode();
    _civilIdImageFocusNode = FocusNode();
    _passportImageFocusNode = FocusNode();
    _firstVehicleNumberFocusNode = FocusNode();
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
    _emailController.dispose();
    _purposeController.dispose();
    _civilIdController.dispose();
    _passportNumberController.dispose();
    _notesController.dispose();
    _firstNameFocusNode.dispose();
    _checkInFocusNode.dispose();
    _checkInTimeFocusNode.dispose();
    _checkOutTimeFocusNode.dispose();
    _checkOutFocusNode.dispose();
    _mobileFocusNode.dispose();
    _emailFocusNode.dispose();
    _purposeFocusNode.dispose();
    _civilIdFocusNode.dispose();
    _passportNumberFocusNode.dispose();
    _civilIdImageFocusNode.dispose();
    _passportImageFocusNode.dispose();
    _firstVehicleNumberFocusNode.dispose();
    _notesFocusNode.dispose();
    super.dispose();
  }

  void _pickDocumentImage({required void Function(String path) onPicked}) {
    onPickPhotos(
      context,
      title: AppLocalizations.current.uploadDocuments,
      onTapCamera: () {
        context.pop();
        context.read<VisitorEntryCubit>().pickImage(ImageSource.camera).then((filePath) {
          if (!mounted) return;
          if (filePath != null) {
            onPicked(filePath);
          }
        });
      },
      onTapGallery: () {
        context.pop();
        storagePermission(context, () async {
          final filePath = await context.read<VisitorEntryCubit>().pickImage(ImageSource.gallery);
          if (!mounted) return;
          if (filePath != null) {
            onPicked(filePath);
          }
        });
      },
    );
  }

  void _pickCivilIdDocument() {
    final cubit = context.read<VisitorEntryCubit>();
    final total = cubit.state.localCivilIdImagePaths.length + cubit.state.civilIdImages.length;
    if (total >= 2) {
      showErrorMessage(
        context: context,
        content: context.localizations.maxCivilIdImagesLimit,
      );
      return;
    }
    _pickDocumentImage(
      onPicked: (filePath) {
        if (!mounted) return;
        context.read<VisitorEntryCubit>().onCivilIdLocalImagePicked(filePath);
        _passportNumberFocusNode.requestFocus();
      },
    );
  }

  void _pickPassportDocument() {
    final cubit = context.read<VisitorEntryCubit>();
    final total = cubit.state.localPassportImagePaths.length + cubit.state.passportImages.length;
    if (total >= 2) {
      showErrorMessage(
        context: context,
        content: context.localizations.maxPassportImagesLimit,
      );
      return;
    }
    _pickDocumentImage(
      onPicked: (filePath) {
        if (!mounted) return;
        context.read<VisitorEntryCubit>().onPassportLocalImagePicked(filePath);
        _notesFocusNode.requestFocus();
      },
    );
  }

  /// Runs on-device OCR on the newly picked vehicle photo and, if a plate
  /// number is recognized, auto-fills the vehicle number field at [index].
  Future<void> _scanAndFillVehicleNumber(int index, String imagePath) async {
    final detectedNumber = await VehicleNumberScannerHelper.scanVehicleNumber(imagePath);
    if (!mounted) return;

    if (detectedNumber != null && detectedNumber.isNotEmpty) {
      context.read<VisitorEntryCubit>().onVehicleNoChanged(index, detectedNumber);
      showSuccessMessage(context: context, content: AppLocalizations.current.vehicleNumberDetected(detectedNumber));
    } else {
      showErrorMessage(context: context, content: AppLocalizations.current.vehicleNumberNotDetected);
    }
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final isAdd = context.read<VisitorEntryCubit>().state.args?.moduleType == VisitorType.add.value;

    return AutofillGroup(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // ── Name ──────────────────────────────────────────────────────
              InputFieldDecoration(
                labelText: localizations.name,
                child: BlocSelector<VisitorEntryCubit, VisitorEntryState, UserNameInput>(
                  selector: (state) => state.firstName,
                  builder: (context, userName) {
                    return CommonTextField(
                      controller: _firstNameController,
                      focusNode: _firstNameFocusNode,
                      inputFormatters: [
                        FilteringTextInputFormatter.deny(RegExp(r'[^\p{L}\p{M}\s.]', unicode: true)),
                      ],
                      hintText: localizations.enterFirstName,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<VisitorEntryCubit>().onFirstNameChanged(value),
                      onEditingComplete: () => _mobileFocusNode.requestFocus(),
                      errorText: userName.displayError?.getErrorMessage(context),
                    );
                  },
                ),
              ),
              const Gap(Spacing.normal),

              // ── Mobile (optional if email filled) ─────────────────────────
              InputFieldDecoration(
                labelText: localizations.mobileNumber,
                child:
                    BlocSelector<VisitorEntryCubit, VisitorEntryState, MobileInput>(
                      selector: (state) => state.mobile,
                      builder: (context, mobileInput) {
                        final errorText = () {
                          final displayError = mobileInput.displayError;
                          if (displayError == null) return null;
                          if (displayError == MobileInputError.required) {
                            return null;
                          }
                          return displayError.getErrorMessage(context);
                        }();
                        return MobileNumberField(
                          isMobileField: true,
                          controller: _mobileNumberController,
                          mobileFocus: _mobileFocusNode,
                          keyboardType: TextInputType.number,
                          hintText: localizations.enterMobileNumber,
                          onEditingComplete: () => _emailFocusNode.requestFocus(),
                          onFieldSubmitted: (_) => _emailFocusNode.requestFocus(),
                          onChanged: (value) => context.read<VisitorEntryCubit>().onMobileChanged(
                            value,
                            _mobileNumberController.country.phoneDetail,
                          ),
                          errorText: errorText,
                          inputFormatter: [FilteringTextInputFormatter.digitsOnly],
                        );
                      },
                    ),
              ),
              const Gap(Spacing.normal),

              // ── Email (optional if mobile filled) ─────────────────────────
              InputFieldDecoration(
                labelText: localizations.emailLabel,
                child:
                    BlocSelector<VisitorEntryCubit, VisitorEntryState, EmailAddressInput>(
                      selector: (state) => state.email,
                      builder: (context, emailInput) {
                        final errorText = () {
                          final displayError = emailInput.displayError;
                          if (displayError == null) return null;
                          if (displayError == EmailAddressInputError.required) {
                            return null;
                          }
                          return displayError.getErrorMessage(context);
                        }();
                        return CommonTextField(
                          controller: _emailController,
                          focusNode: _emailFocusNode,
                          hintText: localizations.enterEmailAddressHint,
                          keyboardType: TextInputType.emailAddress,
                          textInputAction: TextInputAction.next,
                          autofillHints: const [AutofillHints.email],
                          onChanged: (value) => context.read<VisitorEntryCubit>().onEmailChanged(value),
                          onEditingComplete: () {
                            if (isAdd) {
                              _purposeFocusNode.requestFocus();
                            } else {
                              _checkInFocusNode.requestFocus();
                            }
                          },
                          errorText: errorText,
                        );
                      },
                    ),
              ),

              // ── Mobile/Email cross-validation hint ────────────────────────
              BlocSelector<VisitorEntryCubit, VisitorEntryState, bool>(
                selector: (state) => state.hasMobileOrEmail,
                builder: (context, hasMobileOrEmail) {
                  if (hasMobileOrEmail) return const SizedBox.shrink();
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Gap(Spacing.normal),
                      Container(
                        width: double.infinity,
                        decoration: const BoxDecoration(borderRadius: ShapeBorderRadius.medium),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          spacing: Spacing.normal,
                          children: [
                            const Icon(Icons.warning_amber_rounded, size: 22, color: Color(0xFFE61C53)),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                spacing: 4,
                                children: [
                                  Text(
                                    localizations.mobileOrEmailRequiredError,
                                    style: context.textTheme.bodyMedium?.copyWith(
                                      color: const Color(0xFFE61C53),
                                      fontWeight: FontWeight.w500,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  );
                },
              ),

              // ── Check-in / Check-out (edit mode only) ─────────────────────
              if (!isAdd) ...[
                const Gap(Spacing.normal),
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
                                  checkInTimeController.clear();
                                }
                              },
                            ),
                          ),
                        ],
                      ),
                    );
                  },
                ),
                const Gap(Spacing.normal),

                // ── Check-out date/time ──────────────────────────────────────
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
                                  if (context.mounted) context.read<VisitorEntryCubit>().onCheckOutTimeChanged('');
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
              const Gap(Spacing.normal),

              // ── Purpose ───────────────────────────────────────────────────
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
                                otherOption: VisitOfPurpose.other.value,
                                otherLabel: localizations.reason,
                                otherHint: localizations.pleaseEnterReason,
                                initialOtherText: context.read<VisitorEntryCubit>().state.reason.value,
                              ),
                            )
                            .then((value) {
                              if (value != null && context.mounted) {
                                final selected = value is CommonListResult
                                    ? value.selectedItem
                                    : value.toString();
                                final otherText = value is CommonListResult ? value.otherText : null;
                                final cubit = context.read<VisitorEntryCubit>();
                                cubit.onPurposeChanged(selected);
                                _purposeController.text = selected;
                                if (VisitOfPurpose.isOtherLabel(selected)) {
                                  cubit.onReasonChanged(otherText ?? '');
                                }
                                _civilIdFocusNode.requestFocus();
                              }
                            });
                      },
                      textInputAction: TextInputAction.next,
                    );
                  },
                ),
              ),
              const Gap(Spacing.normal),

              // ── Civil ID ──────────────────────────────────────────────────
              InputFieldDecoration(
                labelText: localizations.civilIdLabel,
                child: BlocSelector<VisitorEntryCubit, VisitorEntryState, ExtraInput>(
                  selector: (state) => state.civilId,
                  builder: (context, civilIdInput) {
                    final civilIdErrorText = () {
                      if (civilIdInput.value.isNotEmpty && civilIdInput.value.trim().length < 12) {
                        return localizations.invalidCivilIdLength;
                      }
                      return civilIdInput.getErrorMessage(context);
                    }();
                    return CommonTextField(
                      inputFormatters: [
                        FilteringTextInputFormatter.digitsOnly,
                        LengthLimitingTextInputFormatter(12),
                      ],
                      keyboardType: TextInputType.number,
                      controller: _civilIdController,
                      focusNode: _civilIdFocusNode,
                      hintText: localizations.enterCivilIdHint,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<VisitorEntryCubit>().onCivilIdChanged(value),
                      onEditingComplete: () {
                        if (context.read<VisitorEntryCubit>().state.requiresCivilIdDocument) {
                          _civilIdImageFocusNode.requestFocus();
                        } else {
                          _passportNumberFocusNode.requestFocus();
                        }
                      },
                      errorText: civilIdErrorText,
                    );
                  },
                ),
              ),

              // Civil ID Document Image Picker (inline below Civil ID field)
              BlocSelector<
                VisitorEntryCubit,
                VisitorEntryState,
                ({bool requiresDoc, List<String> localPaths, List<VisitorFileData> uploadedImages})
              >(
                selector: (state) => (
                  requiresDoc: state.requiresCivilIdDocument,
                  localPaths: state.localCivilIdImagePaths,
                  uploadedImages: state.civilIdImages,
                ),
                builder: (context, docState) {
                  if (!docState.requiresDoc) return const SizedBox.shrink();
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Gap(Spacing.normal),
                      _DocumentImagePicker(
                        labelText: '${localizations.civilIdLabel} ${localizations.documentImageLabel} *',
                        focusNode: _civilIdImageFocusNode,
                        localPaths: docState.localPaths,
                        uploadedImages: docState.uploadedImages,
                        onPick: _pickCivilIdDocument,
                        onRemoveLocal: (index) => context.read<VisitorEntryCubit>().onRemoveCivilIdLocalImage(index),
                        onRemoveUploaded: (index) => context.read<VisitorEntryCubit>().onRemoveCivilIdUploadedImage(index),
                        errorText: localizations.civilIdDocumentImageRequired,
                        maxImages: 2,
                        onNext: () {
                          _passportNumberFocusNode.requestFocus();
                        },
                      ),
                    ],
                  );
                },
              ),
              const Gap(Spacing.normal),

              // ── Passport Number ───────────────────────────────────────────
              InputFieldDecoration(
                labelText: localizations.passportNumber,
                child: BlocSelector<VisitorEntryCubit, VisitorEntryState, ExtraInput>(
                  selector: (state) => state.passportNumber,
                  builder: (context, passportInput) {
                    return CommonTextField(
                      inputFormatters: [
                        UpperCaseTextFormatter(),
                        FilteringTextInputFormatter.allow(RegExp(r'[A-Z0-9\-]')),
                      ],
                      controller: _passportNumberController,
                      focusNode: _passportNumberFocusNode,
                      textCapitalization: TextCapitalization.characters,
                      hintText: localizations.enterPassportNumberHint,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<VisitorEntryCubit>().onPassportNumberChanged(value),
                      onEditingComplete: () {
                        if (context.read<VisitorEntryCubit>().state.requiresPassportDocument) {
                          _passportImageFocusNode.requestFocus();
                        } else {
                          _notesFocusNode.requestFocus();
                        }
                      },
                      errorText: passportInput.getErrorMessage(context),
                    );
                  },
                ),
              ),

              // Passport Document Image Picker (inline below Passport Number field)
              BlocSelector<
                VisitorEntryCubit,
                VisitorEntryState,
                ({bool requiresDoc, List<String> localPaths, List<VisitorFileData> uploadedImages})
              >(
                selector: (state) => (
                  requiresDoc: state.requiresPassportDocument,
                  localPaths: state.localPassportImagePaths,
                  uploadedImages: state.passportImages,
                ),
                builder: (context, docState) {
                  if (!docState.requiresDoc) return const SizedBox.shrink();
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Gap(Spacing.normal),
                      _DocumentImagePicker(
                        labelText: '${localizations.passportNumber} ${localizations.documentImageLabel} *',
                        focusNode: _passportImageFocusNode,
                        localPaths: docState.localPaths,
                        uploadedImages: docState.uploadedImages,
                        onPick: _pickPassportDocument,
                        onRemoveLocal: (index) => context.read<VisitorEntryCubit>().onRemovePassportLocalImage(index),
                        onRemoveUploaded: (index) => context.read<VisitorEntryCubit>().onRemovePassportUploadedImage(index),
                        errorText: localizations.passportDocumentImageRequired,
                        maxImages: 2,
                        onNext: () {
                          _notesFocusNode.requestFocus();
                        },
                      ),
                    ],
                  );
                },
              ),

              // ── Civil ID / Passport cross-validation hint ──────────────────
              BlocSelector<VisitorEntryCubit, VisitorEntryState, bool>(
                selector: (state) => state.civilIdOrPassportValid,
                builder: (context, isValid) {
                  if (isValid) return const SizedBox.shrink();
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Gap(Spacing.normal),
                      Container(
                        width: double.infinity,
                        decoration: const BoxDecoration(borderRadius: ShapeBorderRadius.medium),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          spacing: Spacing.normal,
                          children: [
                            const Icon(Icons.warning_amber_rounded, size: 22, color: Color(0xFFE61C53)),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                spacing: 4,
                                children: [
                                  Text(
                                    localizations.civilIdOrPassportRequiredError,
                                    style: context.textTheme.bodyMedium?.copyWith(
                                      color: const Color(0xFFE61C53),
                                      fontWeight: FontWeight.w500,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  );
                },
              ),
              const Gap(Spacing.normal),

              // ── Notes ─────────────────────────────────────────────────────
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
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<VisitorEntryCubit>().onNotesChanged(value),
                      onEditingComplete: () {
                        final cubit = context.read<VisitorEntryCubit>();
                        if (cubit.state.hasVehicle) {
                          _firstVehicleNumberFocusNode.requestFocus();
                        } else {
                          FocusManager.instance.primaryFocus?.unfocus();
                        }
                        WidgetsBinding.instance.addPostFrameCallback((_) {
                          if (_vehiclesSectionKey.currentContext != null) {
                            Scrollable.ensureVisible(
                              _vehiclesSectionKey.currentContext!,
                              duration: const Duration(milliseconds: 300),
                            );
                          }
                        });
                      },
                      errorText: notes.getErrorMessage(context),
                      maxLength: 225,
                    );
                  },
                ),
              ),
            ],
          ),

          // ── Has Vehicle Toggle Card ─────────────────────────────────────────
          const Gap(Spacing.medium),
          BlocSelector<VisitorEntryCubit, VisitorEntryState, bool>(
            selector: (state) => state.hasVehicle,
            builder: (context, hasVehicle) {
              final scheme = context.colorScheme;
              return Container(
                padding: const EdgeInsets.all(Spacing.normal),
                decoration: BoxDecoration(
                  color: scheme.surface.applyOpacity(0.2),
                  borderRadius: ShapeBorderRadius.medium,
                  border: Border.all(color: scheme.onPrimaryContainer.applyOpacity(0.5)),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(Spacing.small),
                      decoration: BoxDecoration(
                        color: scheme.onPrimaryContainer.withValues(alpha: 0.1),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(Icons.directions_car_filled_rounded, color: scheme.onPrimaryContainer, size: 24),
                    ),
                    const Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        spacing: 2,
                        children: [
                          Text(
                            localizations.hasVehicleLabel,
                            style: context.textTheme.titleMedium?.copyWith(
                              fontWeight: FontWeight.bold,
                              color: scheme.onSurface,
                            ),
                          ),
                          Text(
                            localizations.hasVehicleDesc,
                            style: context.textTheme.bodySmall?.copyWith(color: scheme.onSurfaceVariant),
                          ),
                        ],
                      ),
                    ),
                    const Gap(Spacing.small),
                    CustomSwitch(
                      thumbColor: context.colorScheme.onPrimary,
                      activeTrackColor: context.colorScheme.primary,
                      inactiveTrackColor: context.colorScheme.onSurface.applyOpacity(0.2),
                      value: hasVehicle,
                      onChanged: (val) {
                        context.read<VisitorEntryCubit>().onHasVehicleToggled(val);
                        setState(() {
                          _showVehicleErrors = false;
                        });
                        if (val) {
                          WidgetsBinding.instance.addPostFrameCallback((_) {
                            _firstVehicleNumberFocusNode.requestFocus();
                            for (final delay in [50, 100, 200, 300]) {
                              Future.delayed(Duration(milliseconds: delay), () {
                                if (_firstVehicleNumberFocusNode.hasFocus) {
                                  SystemChannels.textInput.invokeMethod('TextInput.hide');
                                }
                              });
                            }
                            Future.delayed(const Duration(milliseconds: 100), () {
                              if (_vehiclesSectionKey.currentContext != null) {
                                Scrollable.ensureVisible(
                                  _vehiclesSectionKey.currentContext!,
                                  duration: const Duration(milliseconds: 300),
                                  curve: Curves.easeInOut,
                                );
                              }
                            });
                          });
                        }
                      },
                    ),
                  ],
                ),
              );
            },
          ),

          // ── Vehicles Section ───────────────────────────────────────────────
          BlocSelector<VisitorEntryCubit, VisitorEntryState, ({bool hasVehicle, List<VehicleFormEntry> vehicles})>(
            selector: (state) => (hasVehicle: state.hasVehicle, vehicles: state.vehicles),
            builder: (context, vehicleState) {
              if (!vehicleState.hasVehicle) return const SizedBox.shrink();
              return Column(
                key: _vehiclesSectionKey,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Gap(Spacing.medium),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    spacing: Spacing.normal,
                    children: [
                      Text(
                        localizations.vehiclesLabel,
                        style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                      ),
                      ...vehicleState.vehicles.asMap().entries.map((entry) {
                        final index = entry.key;
                        final vehicle = entry.value;
                        final normalizedNo = vehicle.vehicleNo.trim().toUpperCase();
                        final isDuplicate = normalizedNo.isNotEmpty &&
                            vehicleState.vehicles.where((v) => v.vehicleNo.trim().toUpperCase() == normalizedNo).length > 1;

                        return _VehicleRow(
                          index: index,
                          focusNode: index == 0 ? _firstVehicleNumberFocusNode : null,
                          vehicleNo: vehicle.vehicleNo,
                          showError: _showVehicleErrors,
                          isDuplicate: isDuplicate,
                          localImagePath: vehicle.localImagePath,
                          uploadedImage: vehicle.uploadedImage,
                          showRemove: vehicleState.vehicles.length > 1,
                          readOnly: false,
                          onVehicleNoChanged: (val) => context.read<VisitorEntryCubit>().onVehicleNoChanged(index, val),
                          onRemove: () => context.read<VisitorEntryCubit>().onRemoveVehicle(index),
                          onViewImage: (imagePath) {
                            context.push('${context.currentPath}/document-view', extra: imagePath);
                          },
                          onPickImage: () async {
                            onPickPhotos(
                              context,
                              title: AppLocalizations.current.uploadDocuments,
                              onTapCamera: () {
                                context.pop();
                                context.read<VisitorEntryCubit>().pickImage(ImageSource.camera).then((filePath) {
                                  if (filePath != null && context.mounted) {
                                    context.read<VisitorEntryCubit>().onVehicleLocalImagePicked(index, filePath);
                                    _scanAndFillVehicleNumber(index, filePath);
                                  }
                                });
                              },
                              onTapGallery: () {
                                context.pop();
                                storagePermission(context, () async {
                                  final filePath = await context.read<VisitorEntryCubit>().pickImage(ImageSource.gallery);
                                  if (filePath != null && context.mounted) {
                                    context.read<VisitorEntryCubit>().onVehicleLocalImagePicked(index, filePath);
                                    _scanAndFillVehicleNumber(index, filePath);
                                  }
                                });
                              },
                            );
                          },
                          onClearImage: () => context.read<VisitorEntryCubit>().onVehicleLocalImagePicked(index, ''),
                        );
                      }),
                      // Add Vehicle button (unlocked in both Add and Edit mode)
                      OutlinedButton.icon(
                        onPressed: () {
                          final cubit = context.read<VisitorEntryCubit>();
                          final hasEmptyNo = cubit.state.vehicles.any((v) => v.vehicleNo.trim().isEmpty);
                          final hasEmptyImg = cubit.state.vehicles.any(
                            (v) => (v.localImagePath == null || v.localImagePath!.isEmpty) && v.uploadedImage == null,
                          );
                          final hasDuplicate = cubit.state.hasDuplicateVehicles;

                          if (hasEmptyNo || hasEmptyImg || hasDuplicate) {
                            setState(() {
                              _showVehicleErrors = true;
                            });
                            return;
                          }

                          cubit.onAddVehicle();
                          setState(() {
                            _showVehicleErrors = false;
                          });
                          WidgetsBinding.instance.addPostFrameCallback((_) {
                            Future.delayed(const Duration(milliseconds: 100), () {
                              if (_vehiclesSectionKey.currentContext != null) {
                                Scrollable.ensureVisible(
                                  _vehiclesSectionKey.currentContext!,
                                  alignment: 1.0,
                                  duration: const Duration(milliseconds: 300),
                                  curve: Curves.easeInOut,
                                );
                              }
                            });
                          });
                        },
                        icon: Icon(Icons.add_rounded, color: context.colorScheme.onPrimaryContainer),
                        label: Text(
                          localizations.addVehicleButton,
                          style: TextStyle(color: context.colorScheme.onPrimaryContainer),
                        ),
                        style: OutlinedButton.styleFrom(
                          side: BorderSide(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.5)),
                          foregroundColor: context.colorScheme.primary,
                          padding: const EdgeInsets.symmetric(vertical: Spacing.normal),
                          shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
                        ),
                      ),
                    ],
                  ),
                ],
              );
            },
          ),
        ],
      ),
    );
  }

}

// ─── Vehicle Row Widget ────────────────────────────────────────────────────────

class _VehicleRow extends StatefulWidget {
  final int index;
  final String vehicleNo;
  final String? localImagePath;
  final VisitorFileData? uploadedImage;
  final bool showRemove;
  final ValueChanged<String> onVehicleNoChanged;
  final VoidCallback onRemove;
  final VoidCallback onPickImage;
  final VoidCallback onClearImage;
  final ValueChanged<String> onViewImage;
  final FocusNode? focusNode;
  final bool showError;
  final bool isDuplicate;
  final bool readOnly;

  const _VehicleRow({
    required this.index,
    required this.vehicleNo,
    required this.localImagePath,
    this.uploadedImage,
    required this.showRemove,
    required this.onVehicleNoChanged,
    required this.onRemove,
    required this.onPickImage,
    required this.onClearImage,
    required this.onViewImage,
    this.focusNode,
    this.showError = false,
    this.isDuplicate = false,
    this.readOnly = false,
  });

  @override
  State<_VehicleRow> createState() => _VehicleRowState();
}

class _VehicleRowState extends State<_VehicleRow> {
  late final TextEditingController _controller;
  final TextEditingController _imagePickerController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _controller = TextEditingController(text: widget.vehicleNo);
  }

  @override
  void didUpdateWidget(covariant _VehicleRow oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.vehicleNo != widget.vehicleNo && _controller.text != widget.vehicleNo) {
      _controller.text = widget.vehicleNo;
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    _imagePickerController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final scheme = context.colorScheme;
    final localizations = context.localizations;
    final hasLocalImage = widget.localImagePath != null && widget.localImagePath!.isNotEmpty;
    final hasUploadedImage = widget.uploadedImage != null;
    final hasImage = hasLocalImage || hasUploadedImage;

    return Container(
      padding: const EdgeInsets.all(Spacing.normal),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: ShapeBorderRadius.large,
        border: Border.all(
          color: (widget.isDuplicate || (widget.showError && (widget.vehicleNo.trim().isEmpty || !hasImage)))
              ? scheme.error.withValues(alpha: 0.5)
              : scheme.onPrimaryContainer.withValues(alpha: 0.5),
          width: 1.5,
        ),
        boxShadow: [
          BoxShadow(color: scheme.shadow.withValues(alpha: 0.04), blurRadius: 10, offset: const Offset(0, 4)),
        ],
      ),
      child: Row(
        spacing: Spacing.normal,
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          // Left: Image Upload Box (80x80)
          GestureDetector(
            onTap: () {
              if (hasImage) {
                // Open full view
                final rawUrl = widget.uploadedImage!.fileUrl;
                final cleanUrl = rawUrl.startsWith('/') ? rawUrl.substring(1) : rawUrl;
                final imageUrl = hasLocalImage
                    ? widget.localImagePath!
                    : (cleanUrl.startsWith('http')
                          ? cleanUrl
                          : '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${cleanUrl.startsWith('document') ? cleanUrl : 'document/$cleanUrl'}');
                widget.onViewImage(imageUrl);
              } else if (!widget.readOnly) {
                widget.onPickImage();
              }
            },
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                Container(
                  width: 80,
                  height: 80,
                  decoration: BoxDecoration(
                    color: scheme.surfaceContainerLow,
                    borderRadius: ShapeBorderRadius.medium,
                    border: Border.all(
                      color: widget.showError && !hasImage ? scheme.error : scheme.onPrimaryContainer.applyOpacity(0.5),
                      style: hasImage ? BorderStyle.none : BorderStyle.solid,
                      width: 1.5,
                    ),
                  ),
                  child: hasImage
                      ? ClipRRect(
                          borderRadius: ShapeBorderRadius.medium,
                          child: hasLocalImage
                              ? Image.file(File(widget.localImagePath!), width: 80, height: 80, fit: BoxFit.cover)
                              : NetworkImageBuilder(
                                  imageUrl: (() {
                                    final rawUrl = widget.uploadedImage!.fileUrl;
                                    final cleanUrl = rawUrl.startsWith('/') ? rawUrl.substring(1) : rawUrl;
                                    return cleanUrl.startsWith('http')
                                        ? cleanUrl
                                        : '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${cleanUrl.startsWith('document') ? cleanUrl : 'document/$cleanUrl'}';
                                  })(),
                                  width: 80,
                                  height: 80,
                                  fit: BoxFit.cover,
                                  placeholderBuilder: (context) => Container(
                                    height: 80,
                                    width: 80,
                                    decoration: BoxDecoration(
                                      color: scheme.surfaceContainerLow,
                                      borderRadius: BorderRadius.circular(20),
                                      border: Border.all(color: scheme.onPrimaryContainer.applyOpacity(0.5)),
                                    ),
                                    child: const Center(child: Icon(Icons.directions_car_filled_rounded, size: 24)),
                                  ),
                                ),
                        )
                      : Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          spacing: 4,
                          children: [
                            Icon(Icons.camera_alt_outlined, color: scheme.onSurfaceVariant, size: 24),
                            Text(
                              localizations.uploadFileText,
                              style: context.textTheme.bodySmall?.copyWith(
                                color: scheme.onSurfaceVariant,
                                fontSize: 10,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ],
                        ),
                ),
                // Full-view tap hint overlay when image exist
                if (hasImage && !widget.readOnly)
                  Positioned(
                    right: -6,
                    top: -6,
                    child: GestureDetector(
                      onTap: widget.onClearImage,
                      child: Container(
                        padding: const EdgeInsets.all(4),
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: scheme.error,
                          boxShadow: [const BoxShadow(color: Colors.black26, blurRadius: 4)],
                        ),
                        child: const Icon(Icons.close_rounded, size: 12, color: Colors.white),
                      ),
                    ),
                  ),
              ],
            ),
          ),

          // Right: Details (Header + TextField)
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: Spacing.small,
              children: [
                // Title + Delete button
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      '${localizations.vehiclesLabel} ${widget.index + 1}',
                      style: context.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                        color: scheme.onSurface,
                      ),
                    ),
                    if (widget.showRemove && !widget.readOnly)
                      InkWell(
                        onTap: widget.onRemove,
                        borderRadius: ShapeBorderRadius.small,
                        child: Container(
                          padding: const EdgeInsets.all(4),
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: scheme.error.withValues(alpha: 0.08),
                          ),
                          child: Icon(Icons.delete_outline_rounded, size: 18, color: scheme.error),
                        ),
                      ),
                  ],
                ),

                // Vehicle Number Input
                CommonTextField(
                  controller: _controller,
                  focusNode: widget.focusNode,
                  textCapitalization: TextCapitalization.characters,
                  readOnly: widget.readOnly,
                  inputFormatters: [UpperCaseTextFormatter(), FilteringTextInputFormatter.allow(RegExp(r'[A-Z0-9\-]'))],
                  hintText: localizations.pleaseEnterVehicleNumber,
                  textInputAction: TextInputAction.next,
                  onChanged: widget.onVehicleNoChanged,
                  errorText: widget.isDuplicate
                      ? localizations.sameVehicleNoNotAllowed
                      : (widget.showError && widget.vehicleNo.trim().isEmpty)
                          ? localizations.pleaseEnterVehicleNumber
                          : null,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ─── Document Image Picker ────────────────────────────────────────────────────

// ─── Document Image Picker ────────────────────────────────────────────────────

class _DocumentImagePicker extends StatefulWidget {
  final String labelText;
  final List<String> localPaths;
  final List<VisitorFileData> uploadedImages;
  final VoidCallback onPick;
  final ValueChanged<int> onRemoveLocal;
  final ValueChanged<int> onRemoveUploaded;
  final FocusNode? focusNode;
  final VoidCallback? onNext;
  final String? errorText;
  final int? maxImages;

  const _DocumentImagePicker({
    required this.labelText,
    required this.localPaths,
    required this.uploadedImages,
    required this.onPick,
    required this.onRemoveLocal,
    required this.onRemoveUploaded,
    this.focusNode,
    this.onNext,
    this.errorText,
    this.maxImages,
  });

  @override
  State<_DocumentImagePicker> createState() => _DocumentImagePickerState();
}

class _DocumentImagePickerState extends State<_DocumentImagePicker> {
  late final TextEditingController _controller;

  @override
  void initState() {
    super.initState();
    _controller = TextEditingController();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final scheme = context.colorScheme;
    final hasImages = widget.localPaths.isNotEmpty || widget.uploadedImages.isNotEmpty;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: Spacing.xSmall,
      children: [
        InputFieldDecoration(
          labelText: widget.labelText,
          child: hasImages
              ? SizedBox(
                  height: 80,
                  child: SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 4),
                      child: Row(
                        children: [
                          // Uploaded Images Previews
                          ...widget.uploadedImages.asMap().entries.expand((entry) {
                            final idx = entry.key;
                            final img = entry.value;
                            final fileUrl = img.fileUrl;
                            final cleanFileUrl = fileUrl.startsWith('/') ? fileUrl.substring(1) : fileUrl;
                            final resolvedUrl = cleanFileUrl.startsWith('http')
                                ? cleanFileUrl
                                : '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${cleanFileUrl.startsWith('document') ? cleanFileUrl : 'document/$cleanFileUrl'}';

                            return [
                              _CompactImageThumbnail(
                                imageUrl: resolvedUrl,
                                onRemove: () => widget.onRemoveUploaded(idx),
                                onTap: () => context.push('${context.currentPath}/document-view', extra: resolvedUrl),
                              ),
                              const Gap(Spacing.normal),
                            ];
                          }),

                          // Local Image Previews
                          ...widget.localPaths.asMap().entries.expand((entry) {
                            final idx = entry.key;
                            final path = entry.value;

                            return [
                              _CompactImageThumbnail(
                                localPath: path,
                                onRemove: () => widget.onRemoveLocal(idx),
                                onTap: () => context.push('${context.currentPath}/document-view', extra: path),
                              ),
                              const Gap(Spacing.normal),
                            ];
                          }),

                          // Add More Button
                          if (widget.maxImages == null ||
                              (widget.localPaths.length + widget.uploadedImages.length) < widget.maxImages!)
                            GestureDetector(
                              onTap: widget.onPick,
                              child: Container(
                                width: 70,
                                height: 70,
                                decoration: BoxDecoration(
                                  color: scheme.surfaceContainerHigh,
                                  borderRadius: ShapeBorderRadius.medium,
                                  border: Border.all(color: scheme.outlineVariant, style: BorderStyle.solid, width: 1.5),
                                ),
                                child: Icon(Icons.add_a_photo_outlined, size: 24, color: scheme.primary),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
                )
              : CommonTextField(
                  controller: _controller,
                  focusNode: widget.focusNode,
                  readOnly: true,
                  hintText: localizations.uploadDocumentImageHint,
                  suffixIcon: SvgImageFromAsset(
                    SvgIcons.icnUploadImage,
                    color: scheme.onSurface,
                    height: 20,
                    width: 20,
                  ),
                  onTap: widget.onPick,
                ),
        ),
        if (!hasImages)
          Padding(
            padding: const EdgeInsets.only(top: 6, bottom: 4),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: Spacing.normal,
              children: [
                const Icon(Icons.warning_amber_rounded, size: 22, color: Color(0xFFE61C53)),
                Expanded(
                  child: Text(
                    widget.errorText ?? localizations.documentImageRequiredErrorHint,
                    style: context.textTheme.bodyMedium?.copyWith(
                      color: const Color(0xFFE61C53),
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

class _CompactImageThumbnail extends StatelessWidget {
  final String? imageUrl;
  final String? localPath;
  final VoidCallback onRemove;
  final VoidCallback onTap;

  const _CompactImageThumbnail({this.imageUrl, this.localPath, required this.onRemove, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final scheme = context.colorScheme;
    final isLocal = localPath != null;

    Widget imageWidget;
    if (isLocal) {
      imageWidget = Image.file(File(localPath!), fit: BoxFit.cover, width: 70, height: 70);
    } else if (imageUrl != null) {
      imageWidget = NetworkImageBuilder(
        imageUrl: imageUrl!,
        fit: BoxFit.cover,
        width: 70,
        height: 70,
        placeholderBuilder: (context) => Container(
          width: 70,
          height: 70,
          color: scheme.surfaceContainerHighest,
          child: const Center(child: Icon(Icons.image_outlined, size: 24)),
        ),
      );
    } else {
      imageWidget = const SizedBox.shrink();
    }

    return Stack(
      clipBehavior: Clip.none,
      children: [
        GestureDetector(
          onTap: onTap,
          child: ClipRRect(borderRadius: ShapeBorderRadius.medium, child: imageWidget),
        ),
        Positioned(
          right: -4,
          top: -4,
          child: GestureDetector(
            onTap: onRemove,
            child: Container(
              padding: const EdgeInsets.all(4),
              decoration: BoxDecoration(shape: BoxShape.circle, color: scheme.error),
              child: Icon(Icons.close, size: 10, color: scheme.onError),
            ),
          ),
        ),
      ],
    );
  }
}

// ─── VisitOfPurpose enum ──────────────────────────────────────────────────────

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

  static bool isOtherLabel(String? label) =>
      label?.trim().toLowerCase() == other.value?.toLowerCase();
}

// ─── Date/Time picker helpers ─────────────────────────────────────────────────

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

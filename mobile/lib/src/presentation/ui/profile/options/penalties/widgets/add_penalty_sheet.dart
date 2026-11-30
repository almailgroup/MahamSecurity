import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/penalty_option_model.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/dashboard_summary/dashboard_summary.dart';
import 'package:security_saas/src/presentation/logic/localization/localization_bloc.dart';
import 'package:security_saas/src/presentation/logic/location_provider/location_provider_cubit.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/penalty_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_employee_picker_screen.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_option_picker_screen.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_site_picker_screen.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/input_formatters.dart';
import 'package:security_saas/src/utils/permission_delegate.dart';
import 'package:security_saas/src/utils/validator.dart';

class TaskPenaltyResult {
  final num amount;
  final String comments;
  final String penaltyOptionId;
  final double? latitude;
  final double? longitude;

  TaskPenaltyResult({
    required this.amount,
    required this.comments,
    required this.penaltyOptionId,
    this.latitude,
    this.longitude,
  });
}

class AddPenaltySheetArgs {
  final bool isTaskDetails;
  final String? prefilledEmployeeId;
  final String? prefilledEmployeeName;
  final int? assigneeUserType;

  const AddPenaltySheetArgs({
    this.isTaskDetails = false,
    this.prefilledEmployeeId,
    this.prefilledEmployeeName,
    this.assigneeUserType,
  });
}

Future<dynamic> showAddPenaltySheet(BuildContext context, {AddPenaltySheetArgs args = const AddPenaltySheetArgs()}) {
  return showModalBottomSheet<dynamic>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (sheetContext) => _AddPenaltySheet(parentContext: context, args: args),
  );
}

class _AddPenaltySheet extends StatefulWidget {
  const _AddPenaltySheet({required this.parentContext, required this.args});

  final BuildContext parentContext;
  final AddPenaltySheetArgs args;

  @override
  State<_AddPenaltySheet> createState() => _AddPenaltySheetState();
}

const int _maxPenaltyImages = 5;
const int _maxPenaltyImageMb = 5;

class _AddPenaltySheetState extends State<_AddPenaltySheet> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _siteController;
  late final TextEditingController _guardController;
  late final TextEditingController _optionController;
  late final TextEditingController _commentsController;
  late final TextEditingController _amountController;
  late final TextEditingController _dateController;

  GuardResponseData? _selectedGuard;
  SiteData? _selectedSite;
  PenaltyOptionModel? _selectedOption;
  late int _assigneeUserType;
  late final bool _canChooseAssigneeType;
  final List<dynamic> _files = [];
  late final DateTime _companyToday;
  late final DateTime _minPenaltyDate;
  String? _locationAddress;
  double? _latitude;
  double? _longitude;
  bool _locationLoading = true;
  bool _locationPermissionDenied = false;
  late final bool _requiresLocation;

  @override
  void initState() {
    super.initState();
    final timezone = RepositoryProvider.of<CommonRepository>(widget.parentContext).getCompanyTimeZone();
    final companyNow = getTimezoneCurrentDate(timezone);
    _companyToday = DateTime(companyNow.year, companyNow.month, companyNow.day);
    _minPenaltyDate = DateTime(_companyToday.year, _companyToday.month - 1, 1);

    _siteController = TextEditingController();
    _guardController = TextEditingController(text: widget.args.prefilledEmployeeName ?? '');
    _optionController = TextEditingController();
    _commentsController = TextEditingController();
    _amountController = TextEditingController();
    _dateController = TextEditingController(text: CommonDateFilterField.formatDate(_companyToday, 'yyyy-MM-dd'));

    final userData = widget.parentContext.read<UserProfileBloc>().state.data;
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    _requiresLocation = userType != UserType.company;
    _canChooseAssigneeType =
        userType == UserType.company || userType == UserType.companyRole || userType == UserType.siteManagement;
    _assigneeUserType = widget.args.prefilledEmployeeId != null
        ? UserType.guard.value
        : widget.args.assigneeUserType == UserType.siteSupervisor.value
        ? UserType.siteSupervisor.value
        : UserType.guard.value;

    if (widget.args.prefilledEmployeeId != null && widget.args.prefilledEmployeeName != null) {
      _selectedGuard = GuardResponseData(id: widget.args.prefilledEmployeeId, name: widget.args.prefilledEmployeeName);
    }

    if (_requiresLocation) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _fetchCurrentLocation());
    } else {
      _locationLoading = false;
    }
  }

  @override
  void dispose() {
    _siteController.dispose();
    _guardController.dispose();
    _optionController.dispose();
    _commentsController.dispose();
    _amountController.dispose();
    _dateController.dispose();
    super.dispose();
  }

  Future<void> _fetchCurrentLocation() async {
    if (!mounted) return;
    final hasPermission = await LocationPermissionDelegate(context).hasPermission;
    if (!mounted) return;
    if (!hasPermission) {
      setState(() {
        _locationLoading = false;
        _locationPermissionDenied = true;
      });
      return;
    }

    setState(() {
      _locationLoading = true;
      _locationPermissionDenied = false;
    });
    try {
      final addressData = await getCurrentLocationData();
      final coordinates = addressData.coordinates;
      if (!mounted) return;
      setState(() {
        _locationLoading = false;
        _locationAddress = addressData.fullAddress;
        _latitude = coordinates != null && coordinates.isNotEmpty ? coordinates[0] : null;
        _longitude = coordinates != null && coordinates.length > 1 ? coordinates[1] : null;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _locationLoading = false);
    }
  }

  bool _hasLocation() => _latitude != null && _longitude != null;

  Future<void> _selectPenaltyOption() async {
    final languageCode = context.read<LocalizationBloc>().state.selectedLanguage.languageCode;
    final result = await Navigator.of(context).push<PenaltyOptionModel>(
      MaterialPageRoute<PenaltyOptionModel>(
        builder: (_) => PenaltyOptionPickerScreen(selectedOptionId: _selectedOption?.id),
      ),
    );

    if (result == null || !mounted) return;
    setState(() {
      _selectedOption = result;
      _optionController.text = result.dropdownLabel(languageCode);
      if (result.amount != null) {
        _amountController.text = result.formattedAmount;
      } else {
        _amountController.clear();
      }
    });
  }

  bool get _selectsSiteFirst => !widget.args.isTaskDetails;

  bool get _isSiteSupervisorSubject => _assigneeUserType == UserType.siteSupervisor.value;

  void _onAssigneeTypeChanged(int? value) {
    if (value == null || value == _assigneeUserType) return;
    setState(() {
      _assigneeUserType = value;
      _selectedSite = null;
      _siteController.clear();
      _selectedGuard = null;
      _guardController.clear();
    });
  }

  Future<void> _selectSite() async {
    final result = await Navigator.of(context).push<SiteData>(
      MaterialPageRoute<SiteData>(builder: (_) => PenaltySitePickerScreen(selectedSiteId: _selectedSite?.id)),
    );
    if (result == null || !mounted) return;
    if (result.id == _selectedSite?.id) return;
    setState(() {
      _selectedSite = result;
      _siteController.text = result.name?.trim().isNotEmpty == true ? result.name!.trim() : result.nameWithEmail;
      _selectedGuard = null;
      _guardController.clear();
    });
  }

  Future<void> _selectGuard() async {
    if (_selectsSiteFirst && _selectedSite == null) {
      showErrorMessage(context: context, content: context.localizations.pleaseSelectSiteFirst);
      return;
    }
    final result = await Navigator.of(context).push<GuardResponseData>(
      MaterialPageRoute<GuardResponseData>(
        builder: (_) => PenaltyEmployeePickerScreen(
          selectedGuardId: _selectedGuard?.id,
          selectedGuardName: _selectedGuard?.name,
          siteId: _selectedSite?.id,
          assigneeUserType: _assigneeUserType,
          isPermission: true,
        ),
      ),
    );

    if (result == null || !mounted) return;
    setState(() {
      _selectedGuard = result;
      _guardController.text = result.name ?? '';
    });
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    if (_selectedOption == null) {
      showErrorMessage(context: context, content: context.localizations.penaltyPleaseSelectOption);
      return;
    }
    if (_requiresLocation && !_hasLocation()) {
      showErrorMessage(context: context, content: context.localizations.locationRequired);
      return;
    }

    if (widget.args.isTaskDetails) {
      final amount = num.tryParse(_amountController.text.trim());
      if (amount == null) return;
      Navigator.of(context).pop(
        TaskPenaltyResult(
          amount: amount,
          comments: _commentsController.text.trim(),
          penaltyOptionId: _selectedOption!.id,
          latitude: _requiresLocation ? _latitude : null,
          longitude: _requiresLocation ? _longitude : null,
        ),
      );
      return;
    }

    final guardId = _selectedGuard?.id;
    if (guardId == null || guardId.isEmpty) {
      showErrorMessage(
        context: context,
        content: _isSiteSupervisorSubject
            ? context.localizations.pleaseSelectSiteSupervisor
            : context.localizations.penaltyPleaseSelectGuard,
      );
      return;
    }

    final amount = num.tryParse(_amountController.text.trim());
    if (amount == null) return;

    final bloc = widget.parentContext.read<PenaltyListBloc>();
    final dashboardSummaryBloc = widget.parentContext.read<DashboardSummaryBloc>();
    final success = await bloc.createPenalty(
      guardId: guardId,
      comments: _commentsController.text.trim(),
      penaltyAmount: amount,
      penaltyOptionId: _selectedOption!.id,
      latitude: _requiresLocation ? _latitude : null,
      longitude: _requiresLocation ? _longitude : null,
      date: _dateController.text.trim().isNotEmpty ? _dateController.text.trim() : null,
      siteId: _selectedSite?.id,
      assigneeUserType: _assigneeUserType,
      attachments: _files,
    );

    if (!mounted) return;
    if (success) {
      showSuccessMessage(context: context, content: context.localizations.penaltyAddedSuccessfully);
      dashboardSummaryBloc.add(const FetchDashboardSummary());
      Navigator.of(context).pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;

    return Padding(
      padding: EdgeInsets.only(bottom: bottomInset),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.92),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.large, Spacing.small),
              child: Text(l10n.addPenalty, style: context.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold)),
            ),
            Flexible(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.large, Spacing.xLarge),
                child: Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (_requiresLocation && _locationPermissionDenied)
                        Container(
                          width: double.infinity,
                          margin: const EdgeInsets.only(bottom: Spacing.medium),
                          padding: const EdgeInsets.all(Spacing.small),
                          decoration: BoxDecoration(
                            color: context.colorScheme.errorContainer.applyOpacity(0.35),
                            borderRadius: ShapeBorderRadius.small,
                          ),
                          child: Text(
                            l10n.incidentReportLocationWarning,
                            style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error),
                          ),
                        ),
                      if (_requiresLocation && _locationLoading)
                        const Padding(
                          padding: EdgeInsets.only(bottom: Spacing.medium),
                          child: Row(
                            children: [
                              LoadingIndicator(size: 18),
                              Gap(Spacing.small),
                              Expanded(child: TextShimmer(width: 180)),
                            ],
                          ),
                        ),
                      if (_requiresLocation && !_locationAddress.isNullOrEmpty)
                        Padding(
                          padding: const EdgeInsets.only(bottom: Spacing.medium),
                          child: InputFieldDecoration(
                            labelText: l10n.locationInformation,
                            child: Container(
                              width: double.infinity,
                              padding: const EdgeInsets.all(Spacing.normal),
                              decoration: BoxDecoration(
                                borderRadius: ShapeBorderRadius.small,
                                border: Border.all(color: context.colorScheme.outline.applyOpacity(0.3)),
                              ),
                              child: Text(_locationAddress ?? '-', style: context.textTheme.bodyMedium),
                            ),
                          ),
                        ),
                      if (_selectsSiteFirst && _canChooseAssigneeType && widget.args.prefilledEmployeeId == null) ...[
                        InputFieldDecoration(
                          labelText: l10n.selectAssigneeType,
                          child: CustomDropDown<int>(
                            items: [UserType.guard.value, UserType.siteSupervisor.value],
                            value: _assigneeUserType,
                            hintText: l10n.selectAssigneeType,
                            itemModel: (val) =>
                                val == UserType.siteSupervisor.value ? l10n.siteSupervisor : l10n.employee,
                            onChanged: _onAssigneeTypeChanged,
                          ),
                        ),
                        const Gap(Spacing.medium),
                      ],
                      if (_selectsSiteFirst) ...[
                        InputFieldDecoration(
                          labelText: '${l10n.select} ${l10n.sitesManagement} *',
                          child: CommonTextField(
                            controller: _siteController,
                            readOnly: true,
                            hintText: '${l10n.select} ${l10n.sitesManagement}',
                            suffixIcon: const Icon(Icons.arrow_drop_down),
                            onTap: _selectSite,
                            validator: (value) {
                              if (_selectedSite == null || value == null || value.trim().isEmpty) {
                                return l10n.pleaseSelectSite;
                              }
                              return null;
                            },
                          ),
                        ),
                        const Gap(Spacing.medium),
                      ],
                      InputFieldDecoration(
                        labelText: '${_isSiteSupervisorSubject ? l10n.selectSiteSupervisor : l10n.selectEmployee} *',
                        child: CommonTextField(
                          controller: _guardController,
                          readOnly: true,
                          hintText: _selectsSiteFirst && _selectedSite == null
                              ? l10n.pleaseSelectSiteFirst
                              : (_isSiteSupervisorSubject ? l10n.selectSiteSupervisor : l10n.selectEmployee),
                          suffixText: _selectedGuard != null ? _selectedSite?.name?.trim() : null,
                          suffixIcon: widget.args.isTaskDetails ? null : const Icon(Icons.arrow_drop_down),
                          onTap: widget.args.isTaskDetails ? null : _selectGuard,
                          validator: (value) {
                            if (value == null || value.trim().isEmpty || _selectedGuard == null) {
                              return _isSiteSupervisorSubject
                                  ? l10n.pleaseSelectSiteSupervisor
                                  : l10n.penaltyPleaseSelectGuard;
                            }
                            return null;
                          },
                        ),
                      ),
                      if (!widget.args.isTaskDetails) ...[
                        const Gap(Spacing.medium),
                        CommonDateFilterField(
                          labelText: '${l10n.date} *',
                          controller: _dateController,
                          dateFormat: 'yyyy-MM-dd',
                          firstDate: _minPenaltyDate,
                          lastDate: _companyToday,
                        ),
                      ],
                      const Gap(Spacing.medium),
                      InputFieldDecoration(
                        labelText: '${l10n.penaltyOption} *',
                        child: CommonTextField(
                          controller: _optionController,
                          readOnly: true,
                          hintText: l10n.selectPenaltyOption,
                          suffixIcon: const Icon(Icons.arrow_drop_down),
                          onTap: _selectPenaltyOption,
                          validator: (value) {
                            if (value == null || value.trim().isEmpty || _selectedOption == null) {
                              return l10n.penaltyPleaseSelectOption;
                            }
                            return null;
                          },
                        ),
                      ),
                      const Gap(Spacing.medium),
                      InputFieldDecoration(
                        labelText: '${l10n.penaltyAmountLabel} *',
                        child: CommonTextField(
                          controller: _amountController,
                          keyboardType: const TextInputType.numberWithOptions(decimal: true),
                          inputFormatters: [DecimalTextInputFormatter(decimalRange: 2)],
                          validator: (value) {
                            final trimmed = value?.trim() ?? '';
                            if (trimmed.isEmpty) return l10n.penaltyPleaseEnterAmount;
                            if (!isOnlyDigit(trimmed.replaceAll('.', ''))) return l10n.penaltyEnterValidAmount;
                            final amount = num.tryParse(trimmed);
                            if (amount == null) return l10n.penaltyEnterValidAmount;
                            if (amount <= 0 || amount > 99999.99) return 'Amount must be between 0 and 99999.99';
                            return null;
                          },
                        ),
                      ),
                      const Gap(Spacing.medium),
                      InputFieldDecoration(
                        labelText: '${l10n.penaltyComments} *',
                        child: CommonTextField(
                          controller: _commentsController,
                          keyboardType: TextInputType.multiline,
                          maxLines: 4,
                          textInputAction: TextInputAction.newline,
                          validator: (value) {
                            if (value == null || value.trim().isEmpty) {
                              return l10n.penaltyPleaseEnterComments;
                            }
                            if (value.trim().length < 5) {
                              return l10n.penaltyCommentsMinLength;
                            }
                            return null;
                          },
                        ),
                      ),
                      if (!widget.args.isTaskDetails) ...[
                        const Gap(Spacing.medium),
                        InputFieldDecoration(
                          labelText: '${l10n.documentsAttachments} (${l10n.optional})',
                          child: _files.isNotEmpty
                              ? BuildFileGrid(
                                  selectImageList: _files,
                                  showUploadFileButton: _files.length < _maxPenaltyImages,
                                  onRemoveFile: (index) {
                                    setState(() => _files.removeAt(index));
                                  },
                                  onAddMoreDocuments: () => _pickFiles(context),
                                  onDocumentTap: (filePath) => showPenaltyImagePreview(context, filePath),
                                )
                              : _AttachImagePlaceholder(onTap: () => _pickFiles(context)),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ),
            BottomButtonView(
              child: ElevatedButton(
                onPressed: _submit,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(l10n.submit),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _pickFiles(BuildContext context) {
    if (_files.length >= _maxPenaltyImages) {
      showErrorMessage(context: context, content: context.localizations.fileCountLimit(_maxPenaltyImages));
      return;
    }
    storagePermission(context, () async {
      final picked = await pickFiles(
        context: context,
        allowedExtensions: ['jpeg', 'jpg', 'png', 'webp'],
        allowMultiple: true,
        maxFileSizeMb: _maxPenaltyImageMb,
        maxFilesCount: _maxPenaltyImages,
        currentFileCount: _files.length,
      );
      if (context.mounted && picked.isNotEmpty) {
        setState(() => _files.addAll(picked));
      }
    });
  }
}

class _AttachImagePlaceholder extends StatelessWidget {
  const _AttachImagePlaceholder({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final cs = context.colorScheme;
    final tt = context.textTheme;
    final l10n = context.localizations;

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(vertical: Spacing.xLarge),
        decoration: BoxDecoration(
          border: Border.all(color: cs.onPrimaryContainer, style: BorderStyle.solid),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SvgImageFromAsset.square(SvgIcons.icnUploadImage, color: cs.primary, size: 28),
            const Gap(Spacing.small),
            Text(
              l10n.selectFile,
              style: tt.bodyMedium?.copyWith(fontWeight: FontWeight.w600, color: cs.onSurface),
            ),
            const Gap(4),
            Text(l10n.maxFiles(_maxPenaltyImages), style: tt.labelSmall?.copyWith(color: cs.onSurfaceVariant)),
            const Gap(2),
            Text(
              l10n.filesSupported('PNG, JPG, JPEG, WEBP'),
              style: tt.labelSmall?.copyWith(color: cs.onSurfaceVariant, fontSize: 10),
            ),
          ],
        ),
      ),
    );
  }
}

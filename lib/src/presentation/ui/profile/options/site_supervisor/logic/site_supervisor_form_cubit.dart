import 'package:common_extensions/common_extensions.dart';
import 'package:image_picker/image_picker.dart';
import 'package:mime/mime.dart';
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/site_supervisor/logic/site_supervisor_form.dart';
import 'package:security_saas/src/presentation/ui/profile/options/site_supervisor/logic/site_supervisor_form_state.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';

base class SiteSupervisorFormCubit extends BaseCubit<SiteSupervisorFormState> {
  SiteSupervisorFormCubit({
    required this.siteSupervisorId,
    required SiteSupervisorGateway gateway,
    required CompanyRepository companyRepository,
    required CommonRepository commonRepository,
    required AmazonRepository amazonRepository,
    required GuardRepository guardRepository,
    required LoadingHandler loadingHandler,
  }) : _gateway = gateway,
       _companyRepository = companyRepository,
       _commonRepository = commonRepository,
       _amazonRepository = amazonRepository,
       _guardRepository = guardRepository,
       _loadingHandler = loadingHandler,
       super(const SiteSupervisorFormState());

  final String? siteSupervisorId;
  final SiteSupervisorGateway _gateway;
  final CompanyRepository _companyRepository;
  final CommonRepository _commonRepository;
  final AmazonRepository _amazonRepository;
  final GuardRepository _guardRepository;
  final LoadingHandler _loadingHandler;

  bool get isEdit => siteSupervisorId != null && siteSupervisorId!.isNotEmpty;

  Future<void> initialize() async {
    final sites = await processRequest(() => _companyRepository.getSiteList(page: 0, limit: 0)) ?? const [];
    final countries = await processRequest(_commonRepository.getCountryList) ?? const [];
    final policies = await processRequest(_gateway.fetchSiteLeavePolicies) ?? const [];
    final selectableSites = sites.where((site) => site.isActive != 0).toList();

    if (!isEdit) {
      emit(
        state.copyWith(
          formReady: true,
          sites: selectableSites,
          countries: countries,
          leavePolicies: policies,
          input: const SiteSupervisorFormInput(),
        ),
      );
      return;
    }

    final details = await processRequest(() => _gateway.fetchDetails(siteSupervisorId!));
    if (details == null) {
      emit(state.copyWith(formReady: true, sites: selectableSites, countries: countries, leavePolicies: policies));
      return;
    }

    var next = state.copyWith(
      formReady: true,
      sites: selectableSites,
      countries: countries,
      leavePolicies: _withAssignedLeavePolicy(policies, details),
      input: SiteSupervisorFormInput.fromDetails(details, timezone: _commonRepository.getCompanyTimeZone()),
      existingDocuments: details.documents,
      profileImage: details.profileImage,
    );
    emit(next);

    if ((details.countryId ?? '').isNotEmpty) {
      final states = await processRequest(() => _commonRepository.getStateList(countryId: details.countryId!));
      if (states != null) emit(state.copyWith(states: states));
    }
    if ((details.stateId ?? '').isNotEmpty) {
      final cities = await processRequest(() => _commonRepository.getCityList(stateId: details.stateId!));
      if (cities != null) emit(state.copyWith(cities: cities));
    }
    if ((details.presentAddressCountryId ?? '').isNotEmpty && !details.isPresentSameAsPermanent) {
      final states = await processRequest(
        () => _commonRepository.getStateList(countryId: details.presentAddressCountryId!),
      );
      if (states != null) emit(state.copyWith(presentStates: states));
    }
    if ((details.presentAddressStateId ?? '').isNotEmpty && !details.isPresentSameAsPermanent) {
      final cities = await processRequest(
        () => _commonRepository.getCityList(stateId: details.presentAddressStateId!),
      );
      if (cities != null) emit(state.copyWith(presentCities: cities));
    }
  }

  DateTime _companyToday() {
    final now = getTimezoneCurrentDate(_commonRepository.getCompanyTimeZone());
    return DateTime(now.year, now.month, now.day);
  }

  Future<CanChangeLeavePolicyResponse> canChangeLeavePolicy(String supervisorId) {
    return processRequest(
      () => _guardRepository.canChangeLeavePolicy(guardId: supervisorId),
      loadingHandler: _loadingHandler.handleLoading,
      throwOnError: true,
    ).then((value) => value!);
  }

  Future<ChangeLeavePolicyPreviewResponse> previewLeavePolicyChange({
    required String supervisorId,
    required String newPolicyId,
  }) {
    return processRequest(
      () => _guardRepository.changeLeavePolicyPreview(guardId: supervisorId, newPolicyId: newPolicyId),
      loadingHandler: _loadingHandler.handleLoading,
      throwOnError: true,
    ).then((value) => value!);
  }

  Future<bool> confirmLeavePolicyChange({
    required String supervisorId,
    required ConfirmLeavePolicyRequest request,
  }) async {
    final saved = await processRequest(
      () => _guardRepository.confirmLeavePolicyChange(guardId: supervisorId, request: request),
      loadingHandler: _loadingHandler.handleLoading,
      throwOnError: true,
    );
    return saved ?? false;
  }

  void updateInput(SiteSupervisorFormInput input) {
    final validation = validateSiteSupervisorForm(input, today: _companyToday());
    emit(state.copyWith(input: input, errors: validation.errors));
  }

  Future<void> onCountryChanged(CountryModel? country) async {
    updateInput(
      state.input.copyWith(
        countryId: country?.id ?? '',
        country: country?.name ?? '',
        clearState: true,
        clearCity: true,
      ),
    );
    emit(state.copyWith(states: const [], cities: const []));
    final countryId = country?.id;
    if (countryId == null || countryId.isEmpty) return;
    final states = await processRequest(
      () => _commonRepository.getStateList(countryId: countryId),
      loadingHandler: _loadingHandler.handleLoading,
    );
    if (states != null) emit(state.copyWith(states: states));
  }

  Future<void> onStateChanged(StateModel? value) async {
    updateInput(state.input.copyWith(stateId: value?.id ?? '', stateName: value?.name ?? '', clearCity: true));
    emit(state.copyWith(cities: const []));
    final stateId = value?.id;
    if (stateId == null || stateId.isEmpty) return;
    final cities = await processRequest(
      () => _commonRepository.getCityList(stateId: stateId),
      loadingHandler: _loadingHandler.handleLoading,
    );
    if (cities != null) emit(state.copyWith(cities: cities));
  }

  void onCityChanged(CityModel? value) {
    updateInput(state.input.copyWith(cityId: value?.id ?? '', city: value?.name ?? ''));
  }

  Future<void> onPresentCountryChanged(CountryModel? country) async {
    updateInput(
      state.input.copyWith(
        presentCountryId: country?.id ?? '',
        presentCountry: country?.name ?? '',
        clearPresentState: true,
        clearPresentCity: true,
      ),
    );
    emit(state.copyWith(presentStates: const [], presentCities: const []));
    final countryId = country?.id;
    if (countryId == null || countryId.isEmpty) return;
    final states = await processRequest(
      () => _commonRepository.getStateList(countryId: countryId),
      loadingHandler: _loadingHandler.handleLoading,
    );
    if (states != null) emit(state.copyWith(presentStates: states));
  }

  Future<void> onPresentStateChanged(StateModel? value) async {
    updateInput(
      state.input.copyWith(presentStateId: value?.id ?? '', presentState: value?.name ?? '', clearPresentCity: true),
    );
    emit(state.copyWith(presentCities: const []));
    final stateId = value?.id;
    if (stateId == null || stateId.isEmpty) return;
    final cities = await processRequest(
      () => _commonRepository.getCityList(stateId: stateId),
      loadingHandler: _loadingHandler.handleLoading,
    );
    if (cities != null) emit(state.copyWith(presentCities: cities));
  }

  void onPresentCityChanged(CityModel? value) {
    updateInput(state.input.copyWith(presentCityId: value?.id ?? '', presentCity: value?.name ?? ''));
  }

  void setSameAsPermanent(bool value) {
    if (!value) {
      updateInput(state.input.copyWith(isPresentSameAsPermanent: false));
      return;
    }
    updateInput(
      state.input.copyWith(
        isPresentSameAsPermanent: true,
        presentAddress: state.input.address,
        presentCountry: state.input.country,
        presentState: state.input.stateName,
        presentCity: state.input.city,
        presentCountryId: state.input.countryId,
        presentStateId: state.input.stateId,
        presentCityId: state.input.cityId,
      ),
    );
  }

  void setLocalProfile(String? path) {
    emit(state.copyWith(localProfilePath: path, removeProfileImage: path == null, clearLocalProfile: path == null));
  }

  void removeExistingProfile() {
    emit(state.copyWith(clearLocalProfile: true, clearProfileImage: true, removeProfileImage: true));
  }

  void addDocuments(List<String> paths) {
    emit(state.copyWith(newDocumentPaths: [...state.newDocumentPaths, ...paths]));
  }

  void removeNewDocument(String path) {
    emit(state.copyWith(newDocumentPaths: state.newDocumentPaths.where((item) => item != path).toList()));
  }

  void removeExistingDocument(String id) {
    emit(
      state.copyWith(
        removedDocumentIds: [...state.removedDocumentIds, id],
        existingDocuments: state.existingDocuments.where((document) => document.id != id).toList(),
      ),
    );
  }

  void removeDocumentAt(int index) {
    if (index < state.existingDocuments.length) {
      final id = state.existingDocuments[index].id;
      if (id != null) removeExistingDocument(id);
      return;
    }
    final newIndex = index - state.existingDocuments.length;
    if (newIndex < 0 || newIndex >= state.newDocumentPaths.length) return;
    removeNewDocument(state.newDocumentPaths[newIndex]);
  }

  void toggleWeekOff(int day) {
    final days = List<int>.from(state.input.weekOffDays);
    if (days.contains(day)) {
      days.remove(day);
    } else if (days.length < 5) {
      days.add(day);
    }
    days.sort();
    updateInput(state.input.copyWith(weekOffDays: days));
  }

  Future<void> submit() async {
    if (state.leavePolicies.isEmpty) return;
    final validation = validateSiteSupervisorForm(state.input, today: _companyToday());
    if (!validation.isValid) {
      emit(state.copyWith(errors: validation.errors, showErrors: true, submitStatus: const ProgressStatus.initial()));
      return;
    }

    emit(state.copyWith(submitStatus: const ProgressStatus.processing(), showErrors: false));
    try {
      String? profileImage = state.removeProfileImage ? null : state.profileImage;
      if (state.localProfilePath != null && state.localProfilePath!.isNotEmpty) {
        final uploaded = await processRequest(
          () => _amazonRepository.uploadUserImagesToS3(
            images: [XFile(state.localProfilePath!)],
            folderType: 'profile',
          ),
          loadingHandler: _loadingHandler.handleLoading,
          throwOnError: true,
        );
        profileImage = uploaded?.isNotEmpty == true ? uploaded!.first.filename : profileImage;
      }

      final documents = <Map<String, dynamic>>[];
      if (state.newDocumentPaths.isNotEmpty) {
        final files = state.newDocumentPaths.map(XFile.new).toList();
        final uploaded = await processRequest(
          () => _amazonRepository.uploadUserImagesToS3(images: files, folderType: 'document'),
          loadingHandler: _loadingHandler.handleLoading,
          throwOnError: true,
        );
        if (uploaded == null) return;
        for (var index = 0; index < uploaded.length; index++) {
          final file = uploaded[index];
          final localPath = index < state.newDocumentPaths.length ? state.newDocumentPaths[index] : '';
          final bytes = await file.xFile?.readAsBytes();
          documents.add({
            'name': path.basename(localPath),
            'size': bytes?.length ?? 0,
            'type': lookupMimeType(localPath) ?? 'application/octet-stream',
            'path': file.filename,
            'thumbnail': file.thumbnail,
          });
        }
      }

      final allowedSiteIds = state.sites.map((site) => site.id).whereType<String>().toSet();
      final body = buildSiteSupervisorPayload(
        input: state.input,
        documents: documents,
        removeDocumentIds: state.removedDocumentIds,
        profileImage: profileImage,
        siteSupervisorId: siteSupervisorId,
        allowedSiteIds: allowedSiteIds,
      );
      final saved = await processRequest(
        () => _gateway.save(body, isEdit: isEdit),
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      if (saved ?? false) {
        emit(state.copyWith(submitStatus: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(submitStatus: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }
}

List<LeavePolicyData> _withAssignedLeavePolicy(List<LeavePolicyData> policies, SiteSupervisorDetails details) {
  final id = details.leavePolicyId?.trim() ?? '';
  if (id.isEmpty || policies.any((item) => item.id == id)) return policies;
  final name = details.leavePolicyName?.trim();
  return [
    LeavePolicyData(
      id: id,
      policyName: name == null || name.isEmpty ? id : name,
      leaveYearType: 1,
    ),
    ...policies,
  ];
}

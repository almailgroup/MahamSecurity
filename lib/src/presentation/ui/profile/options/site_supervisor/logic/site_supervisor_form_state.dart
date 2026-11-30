import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';
import 'package:security_saas/src/data/services/network/response/leave_policy_response.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/site_supervisor/logic/site_supervisor_form.dart';

class SiteSupervisorFormState extends Equatable {
  const SiteSupervisorFormState({
    this.input = const SiteSupervisorFormInput(),
    this.errors = const {},
    this.showErrors = false,
    this.formReady = false,
    this.sites = const [],
    this.leavePolicies = const [],
    this.countries = const [],
    this.states = const [],
    this.cities = const [],
    this.presentStates = const [],
    this.presentCities = const [],
    this.existingDocuments = const [],
    this.removedDocumentIds = const [],
    this.newDocumentPaths = const [],
    this.profileImage,
    this.localProfilePath,
    this.removeProfileImage = false,
    this.submitStatus = const ProgressStatus.initial(),
  });

  final SiteSupervisorFormInput input;
  final Map<SiteSupervisorField, SiteSupervisorErrorCode> errors;
  final bool showErrors;
  final bool formReady;
  final List<SiteData> sites;
  final List<LeavePolicyData> leavePolicies;
  final List<CountryModel> countries;
  final List<StateModel> states;
  final List<CityModel> cities;
  final List<StateModel> presentStates;
  final List<CityModel> presentCities;
  final List<SiteSupervisorDocument> existingDocuments;
  final List<String> removedDocumentIds;
  final List<String> newDocumentPaths;
  final String? profileImage;
  final String? localProfilePath;
  final bool removeProfileImage;
  final ProgressStatus<bool> submitStatus;

  bool get isEdit => input.isEdit;

  SiteSupervisorFormState copyWith({
    SiteSupervisorFormInput? input,
    Map<SiteSupervisorField, SiteSupervisorErrorCode>? errors,
    bool? showErrors,
    bool? formReady,
    List<SiteData>? sites,
    List<LeavePolicyData>? leavePolicies,
    List<CountryModel>? countries,
    List<StateModel>? states,
    List<CityModel>? cities,
    List<StateModel>? presentStates,
    List<CityModel>? presentCities,
    List<SiteSupervisorDocument>? existingDocuments,
    List<String>? removedDocumentIds,
    List<String>? newDocumentPaths,
    String? profileImage,
    String? localProfilePath,
    bool? removeProfileImage,
    bool clearLocalProfile = false,
    bool clearProfileImage = false,
    ProgressStatus<bool>? submitStatus,
  }) {
    return SiteSupervisorFormState(
      input: input ?? this.input,
      errors: errors ?? this.errors,
      showErrors: showErrors ?? this.showErrors,
      formReady: formReady ?? this.formReady,
      sites: sites ?? this.sites,
      leavePolicies: leavePolicies ?? this.leavePolicies,
      countries: countries ?? this.countries,
      states: states ?? this.states,
      cities: cities ?? this.cities,
      presentStates: presentStates ?? this.presentStates,
      presentCities: presentCities ?? this.presentCities,
      existingDocuments: existingDocuments ?? this.existingDocuments,
      removedDocumentIds: removedDocumentIds ?? this.removedDocumentIds,
      newDocumentPaths: newDocumentPaths ?? this.newDocumentPaths,
      profileImage: clearProfileImage ? null : profileImage ?? this.profileImage,
      localProfilePath: clearLocalProfile ? null : localProfilePath ?? this.localProfilePath,
      removeProfileImage: removeProfileImage ?? this.removeProfileImage,
      submitStatus: submitStatus ?? this.submitStatus,
    );
  }

  @override
  List<Object?> get props => [
    input,
    errors,
    showErrors,
    formReady,
    sites,
    leavePolicies,
    countries,
    states,
    cities,
    presentStates,
    presentCities,
    existingDocuments,
    removedDocumentIds,
    newDocumentPaths,
    profileImage,
    localProfilePath,
    removeProfileImage,
    submitStatus,
  ];
}

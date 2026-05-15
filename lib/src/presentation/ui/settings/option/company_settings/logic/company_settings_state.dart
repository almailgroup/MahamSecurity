import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

class CompanySettingsState extends Equatable with FormzMixin {
  CompanySettingsState({
    this.status = const ProgressStatus.initial(),
    this.name = const ExtraTextInput.pure(),
    this.address = const ExtraInput.pure(),
    this.zipCode = const ExtraInput.pure(),
    this.country = const ExtraInput.pure(),
    this.state = const ExtraInput.pure(),
    this.city = const ExtraInput.pure(),
    this.timezone = const ExtraInput.pure(),
    this.countryList = const [],
    this.stateList = const [],
    this.cityList = const [],
    this.selectedCountryId = '',
    this.selectedStateId = '',
    this.countryId = '',
    this.isLoading = true,
    this.selectImage,
    this.removeSelectImage,
    this.companyLogo,
  });

  final ProgressStatus<bool> status;
  final ExtraTextInput name;
  final ExtraInput address;
  final ExtraInput country;
  final ExtraInput state;
  final ExtraInput city;
  final ExtraInput timezone;
  final ExtraInput zipCode;
  final List<CountryModel> countryList;
  final List<StateModel> stateList;
  final List<CityModel> cityList;
  final String? selectedCountryId;
  final String? selectedStateId;
  final String? countryId;
  final bool isLoading;
  final dynamic selectImage;
  final String? removeSelectImage;
  final List<UploadFileResponse>? companyLogo;

  @override
  List<FormzInput<Object, Object?>> get inputs => [name, address, country, state, city, zipCode, timezone];

  @override
  List<Object?> get props => [
    status,
    name,
    address,
    country,
    state,
    city,
    timezone,
    zipCode,
    countryList,
    stateList,
    cityList,
    selectedCountryId,
    selectedStateId,
    isLoading,
    countryId,
    selectImage,
    removeSelectImage,
    companyLogo,
  ];

  CompanySettingsState copyWith({
    ProgressStatus<bool>? status,
    ExtraTextInput? name,
    ExtraInput? address,
    ExtraInput? country,
    ExtraInput? state,
    ExtraInput? city,
    ExtraInput? timezone,
    ExtraInput? zipCode,
    List<CountryModel>? countryList,
    List<StateModel>? stateList,
    List<CityModel>? cityList,
    String? selectedCountryId,
    String? selectedStateId,
    String? countryId,
    bool? isLoading,
    dynamic selectImage,
    String? removeSelectImage,
    List<UploadFileResponse>? companyLogo,
  }) {
    return CompanySettingsState(
      status: status ?? this.status,
      name: name ?? this.name,
      address: address ?? this.address,
      country: country ?? this.country,
      state: state ?? this.state,
      city: city ?? this.city,
      timezone: timezone ?? this.timezone,
      zipCode: zipCode ?? this.zipCode,
      countryList: countryList ?? this.countryList,
      stateList: stateList ?? this.stateList,
      cityList: cityList ?? this.cityList,
      selectedCountryId: selectedCountryId ?? this.selectedCountryId,
      selectedStateId: selectedStateId ?? this.selectedStateId,
      countryId: countryId ?? this.countryId,
      isLoading: isLoading ?? this.isLoading,
      selectImage: selectImage ?? this.selectImage,
      removeSelectImage: removeSelectImage ?? this.removeSelectImage,
      companyLogo: companyLogo ?? this.companyLogo,
    );
  }
}

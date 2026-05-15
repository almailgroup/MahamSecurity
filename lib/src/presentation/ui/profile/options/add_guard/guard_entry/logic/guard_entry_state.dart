import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:geocoding/geocoding.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/data/services/network/response/guard_model.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

class GuardEntryState extends Equatable with FormzMixin {
  final GuardResponseData? args;
  final UserNameInput fullName;
  final EmailAddressInput emailAddress;
  final MobileInput mobile;
  final PasswordInput password;
  final ExtraInput gender;
  final ExtraInput dateOfBirth;
  final ExtraInput height;
  final ExtraInput weight;
  final ExtraInput joinDate;
  final ExtraInput notes;
  final ExtraInput guardCountry;
  final ExtraInput guardState;
  final ExtraInput guardCity;
  final AddressInput address;
  final String? selectedCountryId;
  final String? selectedStateId;
  final ExtraInput guardType;
  final List<UploadFileResponse> guardDocument;
  final List<DocumentResponseModel> guardDocuments;
  final List<dynamic> selectImageList;
  final List<dynamic> removeSelectImageList;
  final Placemark? placeMark;
  final List<CountryModel> countryList;
  final List<StateModel> stateList;
  final List<CityModel> cityList;
  final List<GuardType> guardTypeList;
  final List<DateTime> weekOffDates;
  final ProgressStatus<GuardData> status;
  final ProgressStatus<GuardResponseData> guardDataStatus;
  final ProgressStatus<bool> loadingStatus;

  const GuardEntryState({
    this.args,
    this.fullName = const UserNameInput.pure(),
    this.emailAddress = const EmailAddressInput.pure(),
    this.mobile = const MobileInput.pure(),
    this.password = const PasswordInput.pure(),
    this.gender = const ExtraInput.pure(),
    this.dateOfBirth = const ExtraInput.pure(),
    this.height = const ExtraInput.pure(),
    this.weight = const ExtraInput.pure(),
    this.joinDate = const ExtraInput.pure(),
    this.address = const AddressInput.pure(),
    this.guardCountry = const ExtraInput.pure(),
    this.guardState = const ExtraInput.pure(),
    this.guardCity = const ExtraInput.pure(),
    this.guardType = const ExtraInput.pure(),
    this.notes = const ExtraInput.pure(),
    this.status = const ProgressStatus.initial(),
    this.guardDataStatus = const ProgressStatus.initial(),
    this.loadingStatus = const ProgressStatus.initial(),
    this.placeMark,
    this.countryList = const [],
    this.stateList = const [],
    this.cityList = const [],
    this.guardDocument = const [],
    this.guardDocuments = const [],
    this.selectImageList = const [],
    this.removeSelectImageList = const [],
    this.guardTypeList = const [],
    this.weekOffDates = const [],
    this.selectedCountryId,
    this.selectedStateId,
  });

  @override
  List<Object?> get props => [
    args,
    fullName,
    mobile,
    emailAddress,
    status,
    guardDataStatus,
    loadingStatus,
    password,
    gender,
    dateOfBirth,
    height,
    weight,
    joinDate,
    notes,
    placeMark,
    stateList,
    countryList,
    cityList,
    selectImageList,
    removeSelectImageList,
    guardTypeList,
    guardDocument,
    guardDocuments,
    guardType,
    guardCountry,
    guardState,
    guardCity,
    address,
    selectedCountryId,
    selectedStateId,
    weekOffDates,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [
    fullName,
    mobile,
    emailAddress,
    password,
    gender,
    guardType,
    dateOfBirth,
    joinDate,
    notes,
    guardCountry,
    guardState,
    guardCity,
    address,
  ];

  GuardEntryState copyWith({
    GuardResponseData? args,
    UserNameInput? fullName,
    EmailAddressInput? emailAddress,
    MobileInput? mobile,
    PasswordInput? password,
    ExtraInput? gender,
    ExtraInput? dateOfBirth,
    ExtraInput? height,
    ExtraInput? weight,
    ExtraInput? joinDate,
    ExtraInput? notes,
    ExtraInput? guardCountry,
    ExtraInput? guardState,
    ExtraInput? guardCity,
    AddressInput? address,
    String? selectedCountryId,
    String? selectedStateId,
    ExtraInput? guardType,
    List<UploadFileResponse>? guardDocument,
    List<DocumentResponseModel>? guardDocuments,
    Placemark? placeMark,
    List<CountryModel>? countryList,
    List<StateModel>? stateList,
    List<CityModel>? cityList,
    List<dynamic>? selectImageList,
    List<GuardType>? guardTypeList,
    List<dynamic>? removeSelectImageList,
    ProgressStatus<GuardData>? status,
    ProgressStatus<GuardResponseData>? guardDataStatus,
    ProgressStatus<bool>? loadingStatus,
    List<DateTime>? weekOffDates,
  }) {
    return GuardEntryState(
      args: args ?? this.args,
      fullName: fullName ?? this.fullName,
      emailAddress: emailAddress ?? this.emailAddress,
      mobile: mobile ?? this.mobile,
      password: password ?? this.password,
      gender: gender ?? this.gender,
      dateOfBirth: dateOfBirth ?? this.dateOfBirth,
      height: height ?? this.height,
      weight: weight ?? this.weight,
      joinDate: joinDate ?? this.joinDate,
      notes: notes ?? this.notes,
      guardCountry: guardCountry ?? this.guardCountry,
      guardState: guardState ?? this.guardState,
      guardCity: guardCity ?? this.guardCity,
      address: address ?? this.address,
      selectedCountryId: selectedCountryId ?? this.selectedCountryId,
      selectedStateId: selectedStateId ?? this.selectedStateId,
      guardType: guardType ?? this.guardType,
      guardDocument: guardDocument ?? this.guardDocument,
      guardDocuments: guardDocuments ?? this.guardDocuments,
      placeMark: placeMark ?? this.placeMark,
      countryList: countryList ?? this.countryList,
      stateList: stateList ?? this.stateList,
      cityList: cityList ?? this.cityList,
      selectImageList: selectImageList ?? this.selectImageList,
      guardTypeList: guardTypeList ?? this.guardTypeList,
      removeSelectImageList: removeSelectImageList ?? this.removeSelectImageList,
      status: status ?? this.status,
      guardDataStatus: guardDataStatus ?? this.guardDataStatus,
      loadingStatus: loadingStatus ?? this.loadingStatus,
      weekOffDates: weekOffDates ?? this.weekOffDates,
    );
  }
}

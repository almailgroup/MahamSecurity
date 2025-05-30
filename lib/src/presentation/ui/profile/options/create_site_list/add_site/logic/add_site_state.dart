import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/widgets/widgets.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

final class AddSiteState extends Equatable with FormzMixin {
  final AddSiteArgs? args;
  final ExtraTextInput name;
  final EmailAddressInput email;
  final MobileInput mobile;
  final PasswordInput password;
  final ExtraInput address;
  final ExtraInput country;
  final ExtraInput state;
  final ExtraInput city;
  final ProgressStatus<bool> status;
  final List<CountryModel> countryList;
  final List<StateModel> stateList;
  final List<CityModel> cityList;
  final String? selectedCountryId;
  final String? selectedStateId;

  @override
  List<Object?> get props => [
    args,
    name,
    email,
    mobile,
    password,
    address,
    status,
    countryList,
    country,
    state,
    city,
    stateList,
    cityList,
    selectedCountryId,
    selectedStateId,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [name, email, mobile, password, address, country, city, state];

  const AddSiteState({
    this.args,
    this.name = const ExtraTextInput.pure(),
    this.email = const EmailAddressInput.pure(),
    this.mobile = const MobileInput.pure(),
    this.password = const PasswordInput.pure(),
    this.address = const ExtraInput.pure(),
    this.country = const ExtraInput.pure(),
    this.state = const ExtraInput.pure(),
    this.city = const ExtraInput.pure(),
    this.status = const ProgressStatus.initial(),
    this.countryList = const [],
    this.stateList = const [],
    this.cityList = const [],
    this.selectedCountryId = '',
    this.selectedStateId = '',
  });

  AddSiteState copyWith({
    AddSiteArgs? args,
    ExtraTextInput? name,
    EmailAddressInput? email,
    MobileInput? mobile,
    PasswordInput? password,
    ExtraInput? address,
    ExtraInput? country,
    ExtraInput? state,
    ExtraInput? city,
    ProgressStatus<bool>? status,
    List<CountryModel>? countryList,
    List<StateModel>? stateList,
    List<CityModel>? cityList,
    String? selectedCountryId,
    String? selectedStateId,
  }) {
    return AddSiteState(
      args: args ?? this.args,
      name: name ?? this.name,
      email: email ?? this.email,
      mobile: mobile ?? this.mobile,
      password: password ?? this.password,
      address: address ?? this.address,
      country: country ?? this.country,
      state: state ?? this.state,
      city: city ?? this.city,
      status: status ?? this.status,
      countryList: countryList ?? this.countryList,
      stateList: stateList ?? this.stateList,
      cityList: cityList ?? this.cityList,
      selectedCountryId: selectedCountryId ?? this.selectedCountryId,
      selectedStateId: selectedStateId ?? this.selectedStateId,
    );
  }
}

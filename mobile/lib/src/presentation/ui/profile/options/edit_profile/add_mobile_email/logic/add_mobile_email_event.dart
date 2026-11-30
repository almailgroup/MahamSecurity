import 'package:country_picker/country_picker.dart';

sealed class AddMobileEmailEvent {}

final class OnValidate extends AddMobileEmailEvent {
  final String value;
  final PhoneDetail phoneDetail;

  OnValidate(this.value, this.phoneDetail);
}

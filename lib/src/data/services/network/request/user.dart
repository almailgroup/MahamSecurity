import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'user.g.dart';

@JsonSerializable()
class UpdateProfileRequest extends Equatable {
  const UpdateProfileRequest({required this.profileImage});

  factory UpdateProfileRequest.fromJson(Map<String, dynamic> json) => _$UpdateProfileRequestFromJson(json);

  final String? profileImage;

  @override
  List<Object?> get props => [profileImage];

  Map<String, dynamic> toJson() => _$UpdateProfileRequestToJson(this);
}

@JsonSerializable()
class ChangePasswordRequest extends SetPasswordRequest {
  const ChangePasswordRequest({
    required this.currentPassword,
    required super.newPassword,
    required super.confirmPassword,
  });

  factory ChangePasswordRequest.fromJson(Map<String, dynamic> json) => _$ChangePasswordRequestFromJson(json);

  final String currentPassword;

  @override
  List<Object?> get props => [currentPassword, newPassword, confirmPassword];

  @override
  Map<String, dynamic> toJson() => _$ChangePasswordRequestToJson(this);
}

@JsonSerializable()
class SetPasswordRequest extends Equatable {
  const SetPasswordRequest({required this.newPassword, required this.confirmPassword});

  factory SetPasswordRequest.fromJson(Map<String, dynamic> json) => _$SetPasswordRequestFromJson(json);

  final String newPassword;
  final String confirmPassword;

  @override
  List<Object?> get props => [newPassword, confirmPassword];

  Map<String, dynamic> toJson() => _$SetPasswordRequestToJson(this);
}

@JsonSerializable()
class CityListRequest extends Equatable {
  const CityListRequest({required this.stateId});

  factory CityListRequest.fromJson(Map<String, dynamic> json) => _$CityListRequestFromJson(json);
  @JsonKey(name: 'state_id')
  final String? stateId;

  @override
  List<Object?> get props => [stateId];

  Map<String, dynamic> toJson() => _$CityListRequestToJson(this);
}

@JsonSerializable()
class StateListRequest extends Equatable {
  const StateListRequest({required this.countryId});

  factory StateListRequest.fromJson(Map<String, dynamic> json) => _$StateListRequestFromJson(json);

  @JsonKey(name: 'country_id')
  final String? countryId;

  @override
  List<Object?> get props => [countryId];

  Map<String, dynamic> toJson() => _$StateListRequestToJson(this);
}

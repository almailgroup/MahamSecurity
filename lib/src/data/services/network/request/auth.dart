import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'auth.g.dart';

abstract base class BaseLoginRequest extends Equatable {
  const BaseLoginRequest({required this.pushToken, required this.deviceId});

  final String? pushToken;
  final String? deviceId;

  @override
  List<Object?> get props => [pushToken, deviceId];
}

@JsonSerializable()
final class LoginRequest extends BaseLoginRequest {
  const LoginRequest({
    required this.type,
    required this.email,
    required this.password,
    required super.pushToken,
    required super.deviceId,
  });

  factory LoginRequest.fromJson(Map<String, dynamic> json) => _$LoginRequestFromJson(json);

  final int type; // 1: Mobile, 2: Email
  final String email;
  final String password;

  @override
  List<Object?> get props => [type, email, password, pushToken, deviceId];

  Map<String, dynamic> toJson() => _$LoginRequestToJson(this);
}

@JsonSerializable()
class ForgotPasswordRequest extends Equatable {
  const ForgotPasswordRequest({this.email, this.type = 1, this.mobile});

  factory ForgotPasswordRequest.fromJson(Map<String, dynamic> json) => _$ForgotPasswordRequestFromJson(json);

  final String? email;
  final String? mobile;
  final int type;

  @override
  List<Object?> get props => [email, type, mobile];

  Map<String, dynamic> toJson() => _$ForgotPasswordRequestToJson(this);
}

@JsonSerializable()
class RemoveProfilePictureRequest extends Equatable {
  const RemoveProfilePictureRequest({required this.filepath});

  factory RemoveProfilePictureRequest.fromJson(Map<String, dynamic> json) =>
      _$RemoveProfilePictureRequestFromJson(json);

  final String filepath;

  @override
  List<Object?> get props => [filepath];

  Map<String, dynamic> toJson() => _$RemoveProfilePictureRequestToJson(this);
}

@JsonSerializable()
class DeleteSite extends Equatable {
  const DeleteSite({required this.siteId});

  factory DeleteSite.fromJson(Map<String, dynamic> json) => _$DeleteSiteFromJson(json);

  final String siteId;

  @override
  List<Object?> get props => [siteId];

  Map<String, dynamic> toJson() => _$DeleteSiteToJson(this);
}

@JsonSerializable()
class DeleteGuard extends Equatable {
  const DeleteGuard({required this.guardId});

  factory DeleteGuard.fromJson(Map<String, dynamic> json) => _$DeleteGuardFromJson(json);

  final String guardId;

  @override
  List<Object?> get props => [guardId];

  Map<String, dynamic> toJson() => _$DeleteGuardToJson(this);
}

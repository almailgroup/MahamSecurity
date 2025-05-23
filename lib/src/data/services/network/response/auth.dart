import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/data.dart';

part 'auth.g.dart';

@JsonSerializable()
class AuthSuccessResponse extends Equatable {
  const AuthSuccessResponse({required this.accessToken, required this.refreshToken, required this.user});

  factory AuthSuccessResponse.fromJson(Map<String, dynamic> json) => _$AuthSuccessResponseFromJson(json);

  final String accessToken;
  final String refreshToken;
  final UserData user;

  @override
  List<Object?> get props => [accessToken, refreshToken, user];

  Map<String, dynamic> toJson() => _$AuthSuccessResponseToJson(this);
}

@JsonSerializable()
class ForgotPasswordResponse extends Equatable {
  const ForgotPasswordResponse({required this.token, required this.verifyType, required this.type});

  factory ForgotPasswordResponse.fromJson(Map<String, dynamic> json) => _$ForgotPasswordResponseFromJson(json);

  final String token;
  final int verifyType;
  final int type;

  @override
  List<Object?> get props => [token, verifyType, type];

  Map<String, dynamic> toJson() => _$ForgotPasswordResponseToJson(this);
}

@JsonSerializable()
class ForgotPasswordVerifyResponse extends Equatable {
  const ForgotPasswordVerifyResponse({required this.token});

  factory ForgotPasswordVerifyResponse.fromJson(Map<String, dynamic> json) =>
      _$ForgotPasswordVerifyResponseFromJson(json);

  final String token;

  @override
  List<Object?> get props => [token];

  Map<String, dynamic> toJson() => _$ForgotPasswordVerifyResponseToJson(this);
}

@JsonSerializable()
class VerifyOtpRequest extends Equatable {
  const VerifyOtpRequest({required this.otp, required this.token, required this.verifyType, required this.type});

  factory VerifyOtpRequest.fromJson(Map<String, dynamic> json) => _$VerifyOtpRequestFromJson(json);

  final String otp;
  final String token;
  final int verifyType;
  final int type;

  @override
  List<Object?> get props => [otp, token, verifyType, type];

  Map<String, dynamic> toJson() => _$VerifyOtpRequestToJson(this);
}

@JsonSerializable()
class ResetPasswordRequest extends Equatable {
  const ResetPasswordRequest({
    this.type = 1,
    required this.token,
    required this.password,
    required this.confirmPassword,
  });

  factory ResetPasswordRequest.fromJson(Map<String, dynamic> json) => _$ResetPasswordRequestFromJson(json);

  final int type;
  final String token;
  final String password;
  final String confirmPassword;

  @override
  List<Object?> get props => [type, token, password, confirmPassword];

  Map<String, dynamic> toJson() => _$ResetPasswordRequestToJson(this);
}

@JsonSerializable()
class UploadFileResponse extends Equatable {
  const UploadFileResponse({required this.path, required this.name});

  factory UploadFileResponse.fromJson(Map<String, dynamic> json) => _$UploadFileResponseFromJson(json);

  final String path;
  final String name;

  @override
  List<Object?> get props => [path, name];

  Map<String, dynamic> toJson() => _$UploadFileResponseToJson(this);
}

@JsonSerializable()
class AddSiteRequest extends Equatable {
  const AddSiteRequest({
    this.siteId,
    required this.name,
    required this.email,
    required this.password,
    required this.mobile,
    required this.street,
    required this.city,
    required this.state,
    required this.country,
    required this.zipcode,
    required this.countryId,
    required this.coordinates,
    required this.address,
  });

  factory AddSiteRequest.fromJson(Map<String, dynamic> json) => _$AddSiteRequestFromJson(json);

  final String? siteId;
  final String name;
  final String email;
  final String password;
  final String mobile;
  final String street;
  final String city;
  final String state;
  final String country;
  final String zipcode;
  final String address;
  final String countryId;
  final List<double> coordinates;

  @override
  List<Object?> get props => [
    siteId,
    name,
    email,
    password,
    mobile,
    street,
    city,
    state,
    country,
    zipcode,
    address,
    countryId,
    coordinates,
  ];

  Map<String, dynamic> toJson() => _$AddSiteRequestToJson(this);
}

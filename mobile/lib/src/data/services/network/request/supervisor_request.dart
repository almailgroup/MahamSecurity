import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'supervisor_request.g.dart';

@JsonSerializable(includeIfNull: false)
class SupervisorRequest extends Equatable {
  const SupervisorRequest({this.id, this.name, this.email, this.mobile, this.password, this.roleId});

  factory SupervisorRequest.fromJson(Map<String, dynamic> json) => _$SupervisorRequestFromJson(json);

  final String? id;
  final String? name;
  final String? email;
  final String? mobile;
  final String? password;
  final String? roleId;

  @override
  List<Object?> get props => [id];

  Map<String, dynamic> toJson() => _$SupervisorRequestToJson(this);
}

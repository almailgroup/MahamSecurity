import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'incident_assignment_history.g.dart';

@JsonSerializable()
class IncidentAssignmentHistory extends Equatable {
  const IncidentAssignmentHistory({
    this.id,
    this.incidentReportId,
    this.roleCode,
    this.action,
    this.assignedTo,
    this.assignedBy,
    this.assignmentNotes,
    this.createdAt,
  });

  factory IncidentAssignmentHistory.fromJson(Map<String, dynamic> json) =>
      _$IncidentAssignmentHistoryFromJson(json);

  @JsonKey(name: '_id')
  final String? id;
  final String? incidentReportId;
  final String? roleCode;
  final String? action;
  final List<AssignedUser>? assignedTo;
  final AssignedUser? assignedBy;
  final String? assignmentNotes;
  final DateTime? createdAt;

  Map<String, dynamic> toJson() => _$IncidentAssignmentHistoryToJson(this);

  @override
  List<Object?> get props => [id, incidentReportId, roleCode, action, assignedTo, assignedBy, assignmentNotes, createdAt];
}

@JsonSerializable()
class AssignedUser extends Equatable {
  const AssignedUser({this.id, this.name, this.email, this.profileImage});

  factory AssignedUser.fromJson(Map<String, dynamic> json) => _$AssignedUserFromJson(json);

  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final String? profileImage;

  Map<String, dynamic> toJson() => _$AssignedUserToJson(this);

  @override
  List<Object?> get props => [id, name, email, profileImage];
}

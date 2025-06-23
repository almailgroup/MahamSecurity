import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/data.dart';

part 'complaint_request.g.dart';

@JsonSerializable(includeIfNull: false)
class ComplaintRequest extends Equatable {
  const ComplaintRequest({this.complainId, this.status, this.reply, this.replyDocument, this.removereplyDocument});

  final int? status;
  final String? complainId;
  final String? reply;
  final List<UploadFileResponse>? replyDocument;
  final List<dynamic>? removereplyDocument;

  factory ComplaintRequest.fromJson(Map<String, dynamic> json) => _$ComplaintRequestFromJson(json);

  Map<String, dynamic> toJson() => _$ComplaintRequestToJson(this);

  @override
  List<Object?> get props => [status, reply, complainId, replyDocument, removereplyDocument];
}

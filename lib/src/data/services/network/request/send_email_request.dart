import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'send_email_request.g.dart';

/// A file uploaded to S3 and attached to a broadcast email.
@JsonSerializable(includeIfNull: false)
class SendEmailAttachmentRequest extends Equatable {
  const SendEmailAttachmentRequest({required this.path, this.fileName, this.mimeType, this.size});

  factory SendEmailAttachmentRequest.fromJson(Map<String, dynamic> json) => _$SendEmailAttachmentRequestFromJson(json);

  final String path;
  final String? fileName;
  final String? mimeType;
  final int? size;

  Map<String, dynamic> toJson() => _$SendEmailAttachmentRequestToJson(this);

  @override
  List<Object?> get props => [path, fileName, mimeType, size];
}

@JsonSerializable()
class SendEmailContentData extends Equatable {
  const SendEmailContentData({this.subject, this.description});

  factory SendEmailContentData.fromJson(Map<String, dynamic> json) => _$SendEmailContentDataFromJson(json);

  final String? subject;
  final String? description;

  Map<String, dynamic> toJson() => _$SendEmailContentDataToJson(this);

  SendEmailContentData copyWith({String? subject, String? description}) {
    return SendEmailContentData(subject: subject ?? this.subject, description: description ?? this.description);
  }

  @override
  List<Object?> get props => [subject, description];
}

/// Payload for `send-email/send`.
@JsonSerializable(includeIfNull: false)
class SendEmailRequest extends Equatable {
  const SendEmailRequest({
    required this.targetType,
    this.roleIds,
    this.siteIds,
    this.guardIds,
    required this.contents,
    this.attachments = const [],
  });

  factory SendEmailRequest.fromJson(Map<String, dynamic> json) => _$SendEmailRequestFromJson(json);

  final String targetType;
  final List<String>? roleIds;
  final List<String>? siteIds;
  final List<String>? guardIds;
  final Map<String, SendEmailContentData> contents;
  final List<SendEmailAttachmentRequest> attachments;

  Map<String, dynamic> toJson() => _$SendEmailRequestToJson(this);

  @override
  List<Object?> get props => [targetType, roleIds, siteIds, guardIds, contents, attachments];
}

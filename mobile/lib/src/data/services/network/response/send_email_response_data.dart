import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/services/network/request/request.dart';

part 'send_email_response_data.g.dart';

/// A role or site that a broadcast email was sent to.
@JsonSerializable()
final class SendEmailTargetData extends Equatable {
  const SendEmailTargetData({this.id, this.name});

  factory SendEmailTargetData.fromJson(Map<String, dynamic> json) => _$SendEmailTargetDataFromJson(json);

  final String? id;
  final String? name;

  Map<String, dynamic> toJson() => _$SendEmailTargetDataToJson(this);

  @override
  List<Object?> get props => [id, name];
}

/// A user who received a broadcast email.
@JsonSerializable()
final class SendEmailRecipientData extends Equatable {
  const SendEmailRecipientData({this.id, this.name, this.email, this.userType});

  factory SendEmailRecipientData.fromJson(Map<String, dynamic> json) => _$SendEmailRecipientDataFromJson(json);

  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final int? userType;

  Map<String, dynamic> toJson() => _$SendEmailRecipientDataToJson(this);

  @override
  List<Object?> get props => [id, name, email, userType];
}

/// A file attached to a broadcast email, tolerant of varying key names returned by the API.
@JsonSerializable()
final class SendEmailAttachmentData extends Equatable {
  const SendEmailAttachmentData({this.path, this.fileName, this.mimeType, this.size});

  factory SendEmailAttachmentData.fromJson(Map<String, dynamic> json) {
    return SendEmailAttachmentData(
      path: json['path'] as String? ?? json['fileUrl'] as String? ?? json['url'] as String?,
      fileName: json['fileName'] as String? ?? json['name'] as String?,
      mimeType: json['mimeType'] as String? ?? json['fileType'] as String? ?? json['type'] as String?,
      size: (json['size'] ?? json['fileSize']) is num ? ((json['size'] ?? json['fileSize']) as num).toInt() : null,
    );
  }

  final String? path;
  final String? fileName;
  final String? mimeType;
  final int? size;

  Map<String, dynamic> toJson() => _$SendEmailAttachmentDataToJson(this);

  @override
  List<Object?> get props => [path, fileName, mimeType, size];
}

@JsonSerializable()
class SendEmailData extends Equatable {
  const SendEmailData({
    this.id,
    this.targetType,
    this.subject,
    this.description,
    this.selectedTargets = const [],
    this.recipients = const [],
    this.recipientCount = 0,
    this.contents,
    this.attachments = const [],
    this.createdAt,
  });

  factory SendEmailData.fromJson(Map<String, dynamic> json) => _$SendEmailDataFromJson(json);

  @JsonKey(name: '_id')
  final String? id;
  final String? targetType;
  final String? subject;
  final String? description;
  final List<SendEmailTargetData> selectedTargets;
  final List<SendEmailRecipientData> recipients;
  final int recipientCount;
  final Map<String, SendEmailContentData>? contents;
  final List<SendEmailAttachmentData> attachments;
  final DateTime? createdAt;

  bool get isCompanyTarget => targetType == SendTargetType.company.value;

  String get selectedTargetNames =>
      selectedTargets.map((target) => target.name ?? target.id ?? '').where((name) => name.isNotEmpty).join(', ');

  String resolvedSubject(String languageCode) => contents?[languageCode]?.subject ?? subject ?? '';

  String resolvedDescription(String languageCode) => contents?[languageCode]?.description ?? description ?? '';

  Map<String, dynamic> toJson() => _$SendEmailDataToJson(this);

  @override
  List<Object?> get props => [
    id,
    targetType,
    subject,
    description,
    selectedTargets,
    recipients,
    recipientCount,
    contents,
    attachments,
    createdAt,
  ];
}

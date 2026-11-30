import 'package:json_annotation/json_annotation.dart';

part 'document_response_model.g.dart';

@JsonSerializable()
class DocumentResponseModel {
  DocumentResponseModel({
    this.id,
    this.name,
    // this.type,
    this.fileUrl,
    this.fileType,
    this.fileSize,
    this.thumbnail,
    this.user,
    this.isDeleted,
    this.createdAt,
    this.updatedAt,
    this.v,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  // final int? type;
  final String? fileUrl;
  final String? fileType;
  final int? fileSize;
  final dynamic thumbnail;
  final String? user;
  final int? isDeleted;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  @JsonKey(name: '__v')
  final int? v;

  factory DocumentResponseModel.fromJson(Map<String, dynamic> json) => _$DocumentResponseModelFromJson(json);

  Map<String, dynamic> toJson() => _$DocumentResponseModelToJson(this);
}

import 'package:camera/camera.dart';
import 'package:json_annotation/json_annotation.dart';

part 'aws_media_model.g.dart';

@JsonSerializable()
class Files {
  @JsonKey(name: 'fileKey')
  String? filename;
  @JsonKey(name: 'url')
  String? preSignedUrl;
  String? type;
  String? thumbnail;
  @JsonKey(includeFromJson: false, includeToJson: false)
  XFile? xFile;

  Files({this.filename, this.preSignedUrl, this.type, this.thumbnail, this.xFile});

  factory Files.fromJson(Map<String, dynamic> json) => _$FilesFromJson(json);

  Map<String, dynamic> toJson() => _$FilesToJson(this);
}

import 'dart:io';
import 'dart:typed_data';
import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/utils/enum.dart';

part 'device_media_model.g.dart';

@JsonSerializable()
class DeviceMediaModel {
  final List<DeviceMediaData>? data;

  DeviceMediaModel({
    this.data,
  });

  factory DeviceMediaModel.fromJson(Map<String, dynamic> json) => _$DeviceMediaModelFromJson(json);

  Map<String, dynamic> toJson() => _$DeviceMediaModelToJson(this);
}

@JsonSerializable()
class DeviceMediaData extends Equatable {
  final String? name;
  final String? path;
  final String? thumbnail;
  @JsonKey(unknownEnumValue: DeviceMediaType.image)
  final DeviceMediaType? type;
  final String? date;
  @JsonKey(includeFromJson: false, includeToJson: false)
  final File? file;
  @JsonKey(includeFromJson: false, includeToJson: false)
  final Uint8List? thumbnailBytes;
  final bool isSelected;
  final bool isFromNetwork;
  @JsonKey(includeFromJson: false, includeToJson: false)
  final bool isFromCache;

  const DeviceMediaData({
    this.name,
    this.path,
    this.thumbnail,
    this.type,
    this.date,
    this.file,
    this.thumbnailBytes,
    this.isSelected = false,
    this.isFromNetwork = false,
    this.isFromCache = false,
  });

  factory DeviceMediaData.fromJson(Map<String, dynamic> json) => _$DeviceMediaDataFromJson(json);

  Map<String, dynamic> toJson() => _$DeviceMediaDataToJson(this);

  String get extension => file?.path.split('.').last.toLowerCase() ?? path?.split('.').last.toLowerCase() ?? '';

  @override
  List<Object?> get props => [
    name,
    path,
    thumbnail,
    type,
    date,
    file,
    thumbnailBytes,
    isSelected,
    isFromNetwork,
    isFromCache,
  ];

  DeviceMediaData copyWith({
    String? name,
    String? path,
    String? thumbnail,
    DeviceMediaType? type,
    String? date,
    File? file,
    Uint8List? thumbnailBytes,
    bool? isSelected,
    bool? isFromNetwork,
    bool? isFromCache,
  }) {
    return DeviceMediaData(
      name: name ?? this.name,
      path: path ?? this.path,
      thumbnail: thumbnail ?? this.thumbnail,
      type: type ?? this.type,
      date: date ?? this.date,
      file: file ?? this.file,
      thumbnailBytes: thumbnailBytes ?? this.thumbnailBytes,
      isSelected: isSelected ?? this.isSelected,
      isFromNetwork: isFromNetwork ?? this.isFromNetwork,
      isFromCache: isFromCache ?? this.isFromCache,
    );
  }
}

import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/model/asset_model.dart';

class CreateAssetRequest extends Equatable {
  const CreateAssetRequest({
    required this.name,
    required this.serialNumber,
    required this.category,
    this.condition,
    this.description,
    this.photos,
  });

  final String name;
  final String serialNumber;
  final String category;
  final int? condition;
  final String? description;
  final List<AssetPhotoModel>? photos;

  Map<String, dynamic> toJson() {
    return {
      'name': name,
      'serialNumber': serialNumber,
      'category': category,
      if (condition != null) 'condition': condition,
      'description': description,
      if (photos != null) 'photos': photos!.map((photo) => photo.toJson()).toList(),
    };
  }

  @override
  List<Object?> get props => [name, serialNumber, category, condition, description, photos];
}

class CreateAssetCategoryRequest extends Equatable {
  const CreateAssetCategoryRequest({required this.title, this.id});

  final String title;
  final String? id;

  Map<String, dynamic> toJson() {
    return {if (id != null && id!.isNotEmpty) '_id': id, 'title': title};
  }

  @override
  List<Object?> get props => [title, id];
}

class AssignAssetsRequest extends Equatable {
  const AssignAssetsRequest({
    required this.assetIds,
    this.level,
    this.toSiteId,
    this.toUserId,
    this.notes,
    this.reassign = false,
  });

  final List<String> assetIds;
  final int? level;
  final String? toSiteId;
  final String? toUserId;
  final String? notes;
  final bool reassign;

  Map<String, dynamic> toJson() {
    return {
      if (level != null) 'level': level,
      if (toSiteId != null && toSiteId!.isNotEmpty) 'toSiteId': toSiteId,
      if (toUserId != null && toUserId!.isNotEmpty) 'toUserId': toUserId,
      'assetIds': assetIds,
      if (notes != null) 'notes': notes,
      if (reassign) 'reassign': true,
    };
  }

  @override
  List<Object?> get props => [assetIds, level, toSiteId, toUserId, notes, reassign];
}

class ReturnAssetsRequest extends Equatable {
  const ReturnAssetsRequest({this.lineIds, this.notes});

  final List<String>? lineIds;
  final String? notes;

  Map<String, dynamic> toJson() {
    return {
      if (lineIds != null && lineIds!.isNotEmpty) 'lineIds': lineIds,
      if (notes != null && notes!.isNotEmpty) 'notes': notes,
    };
  }

  @override
  List<Object?> get props => [lineIds, notes];
}

class ReturnAssetByIdRequest extends Equatable {
  const ReturnAssetByIdRequest({this.returnTo, this.notes});

  final String? returnTo;
  final String? notes;

  Map<String, dynamic> toJson() {
    return {
      if (returnTo != null && returnTo!.isNotEmpty) 'returnTo': returnTo,
      if (notes != null && notes!.isNotEmpty) 'notes': notes,
    };
  }

  @override
  List<Object?> get props => [returnTo, notes];
}

class ReassignAssetRequest extends Equatable {
  const ReassignAssetRequest({required this.fromGuardId, required this.toGuardId, this.notes});

  final String fromGuardId;
  final String toGuardId;
  final String? notes;

  Map<String, dynamic> toJson() {
    return {'fromGuardId': fromGuardId, 'toGuardId': toGuardId, if (notes != null && notes!.isNotEmpty) 'notes': notes};
  }

  @override
  List<Object?> get props => [fromGuardId, toGuardId, notes];
}

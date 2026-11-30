import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/model/asset_model.dart';

class AssetDetailsState extends Equatable {
  const AssetDetailsState({
    required this.asset,
    this.loading = false,
    this.loaded = false,
    this.error,
  });

  final AssetModel asset;
  final bool loading;
  /// True only after `GET /assets/:id` succeeds. List-row data is not details.
  final bool loaded;
  final Object? error;

  AssetDetailsState copyWith({
    AssetModel? asset,
    bool? loading,
    bool? loaded,
    Object? error,
  }) {
    return AssetDetailsState(
      asset: asset ?? this.asset,
      loading: loading ?? this.loading,
      loaded: loaded ?? this.loaded,
      error: error,
    );
  }

  @override
  List<Object?> get props => [asset, loading, loaded, error];
}

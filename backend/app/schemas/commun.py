from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class Modele(BaseModel):
    """Champs en camelCase dans le JSON, comme les types de src/domain/types.ts."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)
